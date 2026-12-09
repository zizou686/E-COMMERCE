from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.calendario_laboral import CalendarioLaboral
from app.models.incidencia_pedido import ABIERTA
from app.models.pago import Pago
from app.models.pedido import Pedido, CANCELADO
from app.models.prefijo_postal import PrefijoPostal
from app.models.producto import Producto
from app.models.ruta_postal import RutaPostal
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.envio import CalendarioIn, EnvioOut, PrefijoIn, PrefijoOut, RutaIn, RutaOut
from app.schemas.incidencia import IncidenciaOut, ResolverIncidenciaIn
from app.schemas.pedido import PedidoOut, PedidoResumenOut
from app.schemas.producto import ProductoOut, RevisionIn
from app.schemas.usuario import CategoriaIn, CategoriaOut, EstadoIn, UsuarioOut, VendedorCreate
from app.services import envio_service, pedido_service, producto_service, usuario_service
from app.utils.excepciones import Conflicto, NoEncontrado
from app.utils.permisos import admin_actual

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(admin_actual)])


# usuarios y vendedores
@router.get("/usuarios", response_model=list[UsuarioOut])
def usuarios(rol: str | None = None, estado: str | None = None, limit: int = Query(100, le=500), offset: int = 0,
             db: Session = Depends(get_db)):
    return [usuario_service.serializar(u) for u in usuario_service.listar_usuarios(db, rol, estado, limit, offset)]


@router.patch("/usuarios/{id_usuario}/estado", response_model=UsuarioOut)
def estado_usuario(id_usuario: int, data: EstadoIn, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.cambiar_estado_usuario(db, id_usuario, data.estado, admin))


@router.get("/vendedores")
def vendedores(estado: str | None = None, db: Session = Depends(get_db)):
    return [{"id_vendedor": v.id_vendedor, "id_usuario": v.id_usuario, "nombre_tienda": v.nombre_tienda,
             "correo": v.usuario.correo, "estado": v.estado} for v in usuario_service.listar_vendedores(db, estado)]


@router.post("/vendedores", response_model=UsuarioOut, status_code=201)
def crear_vendedor(data: VendedorCreate, db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.crear_vendedor(db, data))


@router.patch("/vendedores/{id_vendedor}/estado")
def estado_vendedor(id_vendedor: int, data: EstadoIn, db: Session = Depends(get_db)):
    v = usuario_service.cambiar_estado_vendedor(db, id_vendedor, data.estado)
    return {"id_vendedor": v.id_vendedor, "estado": v.estado}


# catálogo
@router.get("/productos", response_model=list[ProductoOut])
def productos(estado: str | None = None, db: Session = Depends(get_db)):
    return [producto_service.serializar(p) for p in producto_service.listar_para_admin(db, estado)]


@router.post("/productos/{id_producto}/aprobar", response_model=ProductoOut)
def aprobar(id_producto: int, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return producto_service.serializar(producto_service.revisar(db, admin, id_producto, True, None))


@router.post("/productos/{id_producto}/rechazar", response_model=ProductoOut)
def rechazar(id_producto: int, data: RevisionIn, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return producto_service.serializar(producto_service.revisar(db, admin, id_producto, False, data.motivo))


@router.patch("/productos/{id_producto}/estado", response_model=ProductoOut)
def estado_producto(id_producto: int, data: EstadoIn, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return producto_service.serializar(producto_service.cambiar_estado_admin(db, admin, id_producto, data.estado))


@router.post("/categorias", response_model=CategoriaOut, status_code=201)
def crear_categoria(data: CategoriaIn, db: Session = Depends(get_db)):
    return producto_service.crear_categoria(db, data)


# pedidos e incidencias
@router.get("/pedidos", response_model=list[PedidoResumenOut])
def pedidos(estado: str | None = None, id_vendedor: int | None = None, limit: int = Query(100, le=500), offset: int = 0,
            db: Session = Depends(get_db)):
    return [pedido_service.resumen(p) for p in pedido_service.listar_admin(db, estado, id_vendedor, limit, offset)]


@router.get("/pedidos/{id_pedido}", response_model=PedidoOut)
def pedido(id_pedido: int, db: Session = Depends(get_db)):
    p = db.get(Pedido, id_pedido)
    if not p:
        raise NoEncontrado("Pedido no encontrado")
    return pedido_service.serializar(p)


@router.get("/incidencias", response_model=list[IncidenciaOut])
def incidencias(estado: str | None = None, tipo: str | None = None, db: Session = Depends(get_db)):
    res = []
    for i in pedido_service.listar_incidencias(db, estado, tipo):
        d = IncidenciaOut.model_validate(i)
        d.contexto = pedido_service.contexto_incidencia(i)
        res.append(d)
    return res


@router.get("/incumplimientos", response_model=list[IncidenciaOut])
def incumplimientos(estado: str | None = ABIERTA, db: Session = Depends(get_db)):
    return incidencias(estado, "INCUMPLIMIENTO_ENVIO", db)


@router.post("/incidencias/{id_incidencia}/resolver", response_model=IncidenciaOut)
def resolver(id_incidencia: int, data: ResolverIncidenciaIn, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    i = pedido_service.resolver_incidencia(db, admin, id_incidencia, data.accion, data.resolucion, data.horas_prorroga)
    return IncidenciaOut.model_validate(i)


@router.post("/procesar-plazos")
def procesar_plazos(db: Session = Depends(get_db)):
    return pedido_service.procesar_plazos(db)


# integración y configuración logística
@router.get("/integracion")
def integracion(db: Session = Depends(get_db)):
    r = envio_service.supervision_integracion(db)
    return {"envios_sin_confirmacion_vencidos": [EnvioOut.model_validate(e) for e in r["envios_sin_confirmacion_vencidos"]],
            "errores_abiertos": [IncidenciaOut.model_validate(i) for i in r["errores_abiertos"]]}


@router.post("/prefijos", response_model=PrefijoOut, status_code=201)
def crear_prefijo(data: PrefijoIn, db: Session = Depends(get_db)):
    if db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo)):
        raise Conflicto("El prefijo ya existe")
    p = PrefijoPostal(**data.model_dump())
    db.add(p)
    db.commit()
    return p


@router.get("/prefijos", response_model=list[PrefijoOut])
def prefijos(db: Session = Depends(get_db)):
    return db.scalars(select(PrefijoPostal).order_by(PrefijoPostal.prefijo)).all()


def _ruta_out(r: RutaPostal) -> dict:
    return {"id_ruta": r.id_ruta, "prefijo_origen": r.prefijo_origen.prefijo, "prefijo_destino": r.prefijo_destino.prefijo,
            "dias_estimados": r.dias_estimados, "activa": r.activa}


@router.post("/rutas", response_model=RutaOut, status_code=201)
def crear_ruta(data: RutaIn, db: Session = Depends(get_db)):
    po = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo_origen))
    pd = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo_destino))
    if not po or not pd:
        raise NoEncontrado("Prefijo de origen o destino no registrado")
    r = db.scalar(select(RutaPostal).where(RutaPostal.id_prefijo_origen == po.id_prefijo, RutaPostal.id_prefijo_destino == pd.id_prefijo))
    if r:
        r.dias_estimados, r.activa = data.dias_estimados, data.activa
    else:
        r = RutaPostal(id_prefijo_origen=po.id_prefijo, id_prefijo_destino=pd.id_prefijo,
                       dias_estimados=data.dias_estimados, activa=data.activa)
        db.add(r)
    db.commit()
    db.refresh(r)
    return _ruta_out(r)


@router.get("/rutas", response_model=list[RutaOut])
def rutas(db: Session = Depends(get_db)):
    return [_ruta_out(r) for r in db.scalars(select(RutaPostal).order_by(RutaPostal.id_ruta))]


@router.put("/calendario-laboral", status_code=200)
def calendario(data: CalendarioIn, db: Session = Depends(get_db)):
    c = db.get(CalendarioLaboral, data.fecha)
    if c:
        c.es_laboral, c.descripcion = data.es_laboral, data.descripcion
    else:
        db.add(CalendarioLaboral(**data.model_dump()))
    db.commit()
    return data


@router.get("/reportes")
def reportes(db: Session = Depends(get_db)):
    def conteo(col):
        return {k: n for k, n in db.execute(select(col, func.count()).group_by(col)).all()}
    return {
        "usuarios": db.scalar(select(func.count(Usuario.id_usuario))),
        "vendedores_por_estado": conteo(Vendedor.estado),
        "productos_por_estado": conteo(Producto.estado),
        "pedidos_por_estado": conteo(Pedido.estado),
        "incidencias_abiertas": len(pedido_service.listar_incidencias(db, ABIERTA)),
        "ingresos_confirmados": float(db.scalar(select(func.coalesce(func.sum(Pago.importe), 0)).where(Pago.estado == "CONFIRMADO")) or 0),
    }
