from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from app.models.carrito import CarritoItem
from app.models.detalle_pedido import DetallePedido
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.producto import Producto, ACTIVO, INACTIVO, BORRADOR, PENDIENTE_REVISION, RECHAZADO
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.producto import ProductoCreate, ProductoOut, ProductoPatch, ProductoUpdate
from app.services import producto_service as svc
from app.services import notificacion_service as notif
from app.utils.excepciones import AppError, Conflicto, Prohibido, NoEncontrado
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import es_admin, vendedor_actual, vendedor_de
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix='/productos', tags=['productos'])

@router.get('', response_model=list[ProductoOut], name='listar_productos', summary='Catálogo de productos (con filtros)')
def listar(q: str | None = None, id_categoria: int | None = None,
           precio_min: float | None = Query(None, ge=0), precio_max: float | None = Query(None, ge=0),
           solo_disponibles: bool = False, edad: int | None = Query(None, ge=0, le=120),
           id_vendedor: int | None = None, estado: str | None = None, stock_bajo: bool = False,
           p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    propietario = (id_vendedor is not None and u.vendedor is not None and 'VENDEDOR' in u.nombres_roles
                   and u.vendedor.id_vendedor == id_vendedor)
    ver_todo = es_admin(u) or propietario
    if (estado or stock_bajo) and not ver_todo:
        raise Prohibido('Los filtros de estado e inventario requieren ser administrador o vendedor propietario')
    return svc.listar_catalogo(db, u, q, id_categoria, precio_min, precio_max, solo_disponibles, edad,
                               p.limit, p.offset, id_vendedor, estado, stock_bajo, ver_todo)

@router.post('', response_model=ProductoOut, status_code=201, name='crear_producto')
def crear(data: ProductoCreate, request: Request, response: Response, v: Vendedor = Depends(vendedor_actual),
          db: Session = Depends(get_db)):
    producto = svc.crear(db, v, data)
    establecer_location(request, response, 'obtener_producto', id_producto=producto.id_producto)
    return svc.serializar(producto)

@router.get('/{id_producto}', response_model=ProductoOut, name='obtener_producto')
def obtener(id_producto: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_visible(db, id_producto, u), u, True)

def _bloquear(db: Session, id_producto: int):
    producto = db.scalar(select(Producto).where(Producto.id_producto == id_producto)
                         .with_for_update().execution_options(populate_existing=True))
    if producto is None:
        raise NoEncontrado('Producto no encontrado')
    return producto

def _aplicar_transicion(db: Session, u: Usuario, id_producto: int, estado: str, motivo: str | None):
    if es_admin(u):
        if estado == RECHAZADO:
            return svc.revisar(db, u, id_producto, False, motivo)
        if estado == ACTIVO:
            if svc.obtener(db, id_producto).estado == PENDIENTE_REVISION:
                return svc.revisar(db, u, id_producto, True, None)
            return svc.cambiar_estado_admin(db, u, id_producto, ACTIVO)
        if estado == INACTIVO:
            return svc.cambiar_estado_admin(db, u, id_producto, INACTIVO)
        raise Conflicto(f'El administrador no puede establecer el estado {estado}')
    v = vendedor_de(u)
    acciones = {PENDIENTE_REVISION: svc.enviar_revision, INACTIVO: svc.desactivar, ACTIVO: svc.reactivar}
    if estado not in acciones:
        raise Conflicto(f'El vendedor no puede establecer el estado {estado}')
    return acciones[estado](db, v, id_producto)

@router.patch('/{id_producto}', response_model=ProductoOut, name='modificar_producto', summary='Editar campos o cambiar estado')
def modificar(id_producto: int, data: ProductoPatch, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    # Serialize product edits and moderation with withdrawal to prevent conflicting transitions.
    if not es_admin(u):
        v = vendedor_de(u)
    producto = _bloquear(db, id_producto)
    if not es_admin(u) and producto.id_vendedor != v.id_vendedor:
        raise Prohibido('El producto pertenece a otro vendedor')
    campos = data.model_dump(exclude_unset=True)
    estado = campos.pop('estado', None)
    motivo = campos.pop('motivo_rechazo', None)
    if motivo is not None and estado != RECHAZADO:
        raise AppError('El motivo solo se admite al rechazar un producto')
    if estado:
        if campos:
            raise AppError('No combine un cambio de estado con la edición de otros campos')
        return svc.serializar(_aplicar_transicion(db, u, id_producto, estado, motivo))
    if not campos:
        raise AppError('No se indicó ningún cambio')
    v = vendedor_de(u)
    if 'stock' in campos and set(campos) <= {'stock', 'stock_minimo'}:
        return svc.serializar(svc.ajustar_stock(db, v, id_producto, campos['stock'], campos.get('stock_minimo')))
    return svc.serializar(svc.actualizar(db, v, id_producto, ProductoUpdate.model_validate(campos)))

@router.post('/{id_producto}/retirar-revision', response_model=ProductoOut, summary='Retirar producto propio de revisión')
def retirar_revision(id_producto: int, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    producto = _bloquear(db, id_producto)
    if producto.id_vendedor != v.id_vendedor:
        raise Prohibido('El producto pertenece a otro vendedor')
    if producto.estado != PENDIENTE_REVISION:
        raise Conflicto('El producto ya no está pendiente de revisión. Actualiza la lista.')
    producto.estado = BORRADOR
    producto.motivo_rechazo = None
    notif.notificar_admins(db, 'PRODUCTO_RETIRADO_REVISION', f'El vendedor retiró el producto #{id_producto} de revisión.')
    db.commit()
    return svc.serializar(producto)

@router.patch('/{id_producto}/borrador', response_model=ProductoOut, summary='Editar un borrador propio')
def editar_borrador(id_producto: int, data: ProductoUpdate, v: Vendedor = Depends(vendedor_actual),
                    db: Session = Depends(get_db)):
    producto = _bloquear(db, id_producto)
    if producto.id_vendedor != v.id_vendedor:
        raise Prohibido('El producto pertenece a otro vendedor')
    if producto.estado not in (BORRADOR, RECHAZADO):
        raise Conflicto('El producto cambió de estado. Vuelve a la lista antes de editarlo.')
    return svc.serializar(svc.actualizar(db, v, id_producto, data))


@router.delete('/{id_producto}', status_code=204, response_class=Response, summary='Eliminar producto propio no publicado')
def eliminar(id_producto: int, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    producto = _bloquear(db, id_producto)
    if producto.id_vendedor != v.id_vendedor:
        raise Prohibido('No puedes eliminar un producto de otra tienda.')
    if producto.estado not in (BORRADOR, PENDIENTE_REVISION, RECHAZADO):
        raise Conflicto('Solo puedes eliminar productos que aún no están publicados.')
    if (db.scalar(select(DetallePedido.id_producto).where(DetallePedido.id_producto == id_producto).limit(1)) is not None
            or db.scalar(select(CarritoItem.id_producto).where(CarritoItem.id_producto == id_producto).limit(1)) is not None):
        raise Conflicto('Este producto está asociado a una compra o carrito y no se puede eliminar.')
    try:
        if producto.estado == PENDIENTE_REVISION:
            notif.notificar_admins(db, 'PRODUCTO_RETIRADO_REVISION',
                                  f'El vendedor eliminó el producto #{id_producto} de la lista de revisión.')
        producto.categorias.clear()
        db.flush()
        db.delete(producto)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise Conflicto('Este producto está relacionado con otros registros y no se puede eliminar.') from exc
    return Response(status_code=204)
