from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.producto import ACTIVO, INACTIVO, PENDIENTE_REVISION, RECHAZADO
from app.models.usuario import Usuario
from app.schemas.producto import ProductoCreate, ProductoOut, ProductoPatch, ProductoUpdate
from app.services import producto_service as svc
from app.utils.excepciones import AppError, Conflicto, Prohibido
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import es_admin, vendedor_actual, vendedor_de
from app.utils.seguridad import get_usuario_actual
from app.models.vendedor import Vendedor

router = APIRouter(prefix="/productos", tags=["productos"])


@router.get("", response_model=list[ProductoOut], name="listar_productos",
            summary="Catálogo de productos (con filtros)",
            description="Un único recurso para todos los actores. Sin credenciales especiales devuelve el catálogo "
                        "público. El administrador, o el vendedor que consulta `id_vendedor=<su id>`, ven además los "
                        "productos en cualquier estado y pueden usar `estado` y `stock_bajo`.")
def listar(q: str | None = None, id_categoria: int | None = None,
           precio_min: float | None = Query(None, ge=0), precio_max: float | None = Query(None, ge=0),
           solo_disponibles: bool = False, edad: int | None = Query(None, ge=0, le=120),
           id_vendedor: int | None = None, estado: str | None = None,
           stock_bajo: bool = Query(False, description="Solo productos con stock <= stock mínimo"),
           p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    propietario = (id_vendedor is not None and u.vendedor is not None and "VENDEDOR" in u.nombres_roles
                   and u.vendedor.id_vendedor == id_vendedor)
    ver_todo = es_admin(u) or propietario
    if (estado or stock_bajo) and not ver_todo:
        raise Prohibido("Los filtros 'estado' y 'stock_bajo' requieren ser administrador o el vendedor propietario")
    return svc.listar_catalogo(db, u, q, id_categoria, precio_min, precio_max, solo_disponibles, edad,
                               p.limit, p.offset, id_vendedor, estado, stock_bajo, ver_todo)


@router.post("", response_model=ProductoOut, status_code=201, name="crear_producto", summary="Crear producto (vendedor)")
def crear(data: ProductoCreate, request: Request, response: Response, v: Vendedor = Depends(vendedor_actual),
          db: Session = Depends(get_db)):
    producto = svc.crear(db, v, data)
    establecer_location(request, response, "obtener_producto", id_producto=producto.id_producto)
    return svc.serializar(producto)


@router.get("/{id_producto}", response_model=ProductoOut, name="obtener_producto")
def obtener(id_producto: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_visible(db, id_producto, u), u, True)


def _aplicar_transicion(db: Session, u: Usuario, id_producto: int, estado: str, motivo: str | None):
    """Máquina de estados del producto expresada como PATCH {estado}."""
    if es_admin(u):
        if estado == RECHAZADO:
            return svc.revisar(db, u, id_producto, False, motivo)
        if estado == ACTIVO:
            if svc.obtener(db, id_producto).estado == PENDIENTE_REVISION:
                return svc.revisar(db, u, id_producto, True, None)
            return svc.cambiar_estado_admin(db, u, id_producto, ACTIVO)
        if estado == INACTIVO:
            return svc.cambiar_estado_admin(db, u, id_producto, INACTIVO)
        raise Conflicto(f"El administrador no puede establecer el estado {estado}")
    v = vendedor_de(u)
    acciones = {PENDIENTE_REVISION: svc.enviar_revision, INACTIVO: svc.desactivar, ACTIVO: svc.reactivar}
    if estado not in acciones:
        raise Conflicto(f"El vendedor no puede establecer el estado {estado}")
    return acciones[estado](db, v, id_producto)


@router.patch("/{id_producto}", response_model=ProductoOut, name="modificar_producto",
              summary="Editar campos o cambiar el estado de un producto",
              description="Dos usos, mutuamente excluyentes: (1) editar campos (vendedor propietario) o "
                          "(2) enviar `estado`: vendedor → PENDIENTE_REVISION | INACTIVO | ACTIVO; "
                          "administrador → ACTIVO (aprueba si estaba en revisión) | RECHAZADO (+ `motivo_rechazo`) | INACTIVO.")
def modificar(id_producto: int, data: ProductoPatch, u: Usuario = Depends(get_usuario_actual),
              db: Session = Depends(get_db)):
    campos = data.model_dump(exclude_unset=True)
    estado = campos.pop("estado", None)
    motivo = campos.pop("motivo_rechazo", None)
    if motivo is not None and estado != RECHAZADO:
        raise AppError("'motivo_rechazo' solo se admite junto con estado=RECHAZADO")
    if estado:
        if campos:
            raise AppError("No combine un cambio de estado con la edición de otros campos")
        return svc.serializar(_aplicar_transicion(db, u, id_producto, estado, motivo))
    if not campos:
        raise AppError("No se indicó ningún cambio")
    v = vendedor_de(u)
    # Ajuste de inventario puro: conserva la alerta de stock bajo y no devuelve a BORRADOR un producto rechazado
    if "stock" in campos and set(campos) <= {"stock", "stock_minimo"}:
        return svc.serializar(svc.ajustar_stock(db, v, id_producto, campos["stock"], campos.get("stock_minimo")))
    return svc.serializar(svc.actualizar(db, v, id_producto, ProductoUpdate.model_validate(campos)))
