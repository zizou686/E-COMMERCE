from datetime import datetime
from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.database import get_db
from app.models.pedido import Pedido, EN_PREPARACION, ENVIADO, LISTO_PARA_ENVIO
from app.models.incidencia_pedido import IncidenciaPedido, ABIERTA
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.envio import EnvioOut
from app.schemas.pedido import HistorialOut, PedidoOut, PedidoPatch, PedidoResumenOut
from app.services import envio_service, pedido_service as svc
from app.utils.excepciones import Conflicto, Prohibido, NoEncontrado
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import es_admin, vendedor_actual, vendedor_de, vendedor_usuario_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix='/pedidos', tags=['pedidos'])

class PedidoListaOut(PedidoResumenOut):
    nombres_productos: list[str] = Field(default_factory=list)
    tienda: str | None = None
    estado_reporte: str | None = None


def resumen_con_productos(pedido: Pedido) -> dict:
    return {**svc.resumen(pedido),
            'nombres_productos': list(dict.fromkeys(d.nombre_producto_compra for d in pedido.detalles)),
            'tienda': pedido.vendedor.nombre_tienda if pedido.vendedor else None}


@router.get('', response_model=list[PedidoListaOut], name='listar_pedidos', summary='Listar pedidos según mi rol')
def listar(estado: str | None = None, id_vendedor: int | None = None, id_compra: int | None = None,
           p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    if not es_admin(u) and 'VENDEDOR' in u.nombres_roles:
        vendedor_de(u)
    filas = svc.listar_visibles(db, u, estado, id_vendedor, id_compra, p.limit, p.offset)
    resultados = [resumen_con_productos(x) for x in filas]
    # One query for the buyer's visible orders; open reports take precedence over answered ones.
    if 'COMPRADOR' in u.nombres_roles and not es_admin(u):
        propios = [x.id_pedido for x in filas if x.compra.id_usuario == u.id_usuario]
        estados = {}
        if propios:
            for ident, est in db.execute(select(IncidenciaPedido.id_pedido, IncidenciaPedido.estado).where(
                    IncidenciaPedido.id_pedido.in_(propios), IncidenciaPedido.tipo == 'REPORTE_COMPRADOR')):
                if est == ABIERTA or ident not in estados:
                    estados[ident] = est
        for resultado in resultados:
            resultado['estado_reporte'] = estados.get(resultado['id_pedido'])
    return resultados

@router.get('/{id_pedido}', response_model=PedidoOut, name='obtener_pedido')
def obtener(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_autorizado(db, id_pedido, u))

@router.patch('/{id_pedido}', response_model=PedidoOut, summary='Avanzar el estado del pedido (vendedor)')
def modificar(id_pedido: int, data: PedidoPatch, u: Usuario = Depends(vendedor_usuario_actual),
              v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    acciones = {EN_PREPARACION: svc.iniciar_preparacion, LISTO_PARA_ENVIO: svc.marcar_listo}
    if data.estado == ENVIADO:
        raise Conflicto('El envío se registra desde el botón Registrar envío con paquetería')
    if data.estado not in acciones:
        raise Conflicto('El vendedor no puede establecer ese estado')
    return svc.serializar(acciones[data.estado](db, v, u, id_pedido))

@router.get('/{id_pedido}/historial', response_model=list[HistorialOut])
def historial(id_pedido: int, p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return p.rebanar(list(svc.obtener_autorizado(db, id_pedido, u).historial))

@router.post('/{id_pedido}/envio', response_model=EnvioOut, status_code=201, name='crear_envio', summary='Registrar el envío del pedido (vendedor)')
def crear_envio(id_pedido: int, request: Request, response: Response, u: Usuario = Depends(vendedor_usuario_actual),
                v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    pedido = envio_service.marcar_enviado(db, v, u, id_pedido)
    establecer_location(request, response, 'obtener_envio', id_pedido=id_pedido)
    return pedido.envio

@router.get('/{id_pedido}/envio', response_model=EnvioOut, name='obtener_envio', summary='Seguimiento del envío')
def obtener_envio(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return envio_service.obtener_envio_autorizado(db, u, id_pedido)

# Reports are stored in the existing incident table and handled by the existing admin module.
class ReporteIn(BaseModel):
    descripcion: str = Field(min_length=10, max_length=1000)

    @field_validator('descripcion', mode='before')
    @classmethod
    def limpiar(cls, valor):
        return valor.strip() if isinstance(valor, str) else valor

class ReporteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_incidencia: int
    id_pedido: int
    tipo: str
    descripcion: str
    estado: str
    fecha_creacion: datetime
    fecha_resolucion: datetime | None = None
    resolucion: str | None = None


def _pedido_y_tipo(db: Session, id_pedido: int, usuario: Usuario, bloquear: bool = False):
    stmt = select(Pedido).where(Pedido.id_pedido == id_pedido)
    if bloquear:
        stmt = stmt.with_for_update().execution_options(populate_existing=True)
    pedido = db.scalar(stmt)
    if pedido is None:
        raise NoEncontrado('Pedido no encontrado')
    if 'VENDEDOR' in usuario.nombres_roles:
        v = vendedor_de(usuario)
        if pedido.id_vendedor == v.id_vendedor:
            return pedido, 'REPORTE_VENDEDOR'
    if 'COMPRADOR' in usuario.nombres_roles and pedido.compra.id_usuario == usuario.id_usuario:
        return pedido, 'REPORTE_COMPRADOR'
    raise Prohibido('Solo puedes reportar problemas de tus propios pedidos')

@router.get('/{id_pedido}/reportes', response_model=list[ReporteOut], summary='Consultar mis reportes de un pedido')
def listar_reportes(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    pedido, tipo = _pedido_y_tipo(db, id_pedido, u)
    return db.scalars(select(IncidenciaPedido).where(IncidenciaPedido.id_pedido == pedido.id_pedido,
                      IncidenciaPedido.tipo == tipo).order_by(IncidenciaPedido.id_incidencia.desc())).all()

@router.post('/{id_pedido}/reportes', response_model=ReporteOut, status_code=201, summary='Reportar un problema de mi pedido')
def crear_reporte(id_pedido: int, data: ReporteIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    if 'COMPRADOR' not in u.nombres_roles or 'VENDEDOR' in u.nombres_roles:
        raise Prohibido('Solo el comprador puede enviar reportes.')
    pedido, tipo = _pedido_y_tipo(db, id_pedido, u, bloquear=True)
    existente = db.scalar(select(IncidenciaPedido.id_incidencia).where(IncidenciaPedido.id_pedido == pedido.id_pedido,
                          IncidenciaPedido.tipo == tipo, IncidenciaPedido.estado == ABIERTA))
    if existente is not None:
        raise Conflicto('Ya tienes un reporte abierto para este pedido. Consulta su respuesta.')
    reporte = IncidenciaPedido(id_pedido=pedido.id_pedido, tipo=tipo, descripcion=data.descripcion, estado=ABIERTA)
    db.add(reporte)
    db.flush()
    db.commit()
    db.refresh(reporte)
    return reporte


@router.get('/{id_pedido}/reportes/{id_incidencia}', response_model=ReporteOut,
            summary='Consultar un reporte atendido de mi tienda')
def detalle_reporte_vendedor(id_pedido: int, id_incidencia: int,
                             u: Usuario = Depends(vendedor_usuario_actual),
                             v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    pedido = db.scalar(select(Pedido).where(Pedido.id_pedido == id_pedido,
                                          Pedido.id_vendedor == v.id_vendedor))
    if pedido is None:
        raise NoEncontrado('No encontramos este reporte.')
    reporte = db.scalar(select(IncidenciaPedido).where(
        IncidenciaPedido.id_incidencia == id_incidencia,
        IncidenciaPedido.id_pedido == pedido.id_pedido,
        IncidenciaPedido.tipo == 'REPORTE_COMPRADOR',
        IncidenciaPedido.estado == 'RESUELTA'))
    if reporte is None:
        raise NoEncontrado('No encontramos este reporte.')
    return reporte
