from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.incidencia_pedido import IncidenciaPedido, ABIERTA
from app.models.usuario import Usuario
from app.schemas.incidencia import IncidenciaOut, IncidenciaPatch
from app.services import pedido_service, notificacion_service as notif
from app.utils.excepciones import AppError, Conflicto, NoEncontrado
from app.utils.http import Paginacion
from app.utils.permisos import admin_actual

router = APIRouter(prefix='/incidencias', tags=['incidencias'], dependencies=[Depends(admin_actual)])


def _con_contexto(i) -> IncidenciaOut:
    out = IncidenciaOut.model_validate(i)
    out.contexto = pedido_service.contexto_incidencia(i)
    return out


@router.get('', response_model=list[IncidenciaOut], name='listar_incidencias', summary='Listar incidencias')
def listar(estado: str | None = None, tipo: str | None = None, id_pedido: int | None = None,
           p: Paginacion = Depends(), db: Session = Depends(get_db)):
    return [_con_contexto(i) for i in pedido_service.listar_incidencias(db, estado, tipo, id_pedido, p.limit, p.offset)]


@router.get('/{id_incidencia}', response_model=IncidenciaOut, name='obtener_incidencia')
def obtener(id_incidencia: int, db: Session = Depends(get_db)):
    return _con_contexto(pedido_service.obtener_incidencia(db, id_incidencia))


@router.patch('/{id_incidencia}', response_model=IncidenciaOut, summary='Resolver una incidencia')
def resolver(id_incidencia: int, data: IncidenciaPatch, admin: Usuario = Depends(admin_actual),
             db: Session = Depends(get_db)):
    # Serialize competing resolutions and persist notices with the service's existing commit.
    i = db.scalar(select(IncidenciaPedido).where(IncidenciaPedido.id_incidencia == id_incidencia)
                  .with_for_update().execution_options(populate_existing=True))
    if i is None:
        raise NoEncontrado('No encontramos este reporte.')
    if i.estado != ABIERTA:
        raise Conflicto('Este reporte ya tiene una respuesta. Actualiza la lista.')
    texto = data.resolucion.strip()
    if not texto or len(texto) > 500:
        raise AppError('Escribe una respuesta de 1 a 500 caracteres.')
    if i.tipo in ('REPORTE_COMPRADOR', 'REPORTE_VENDEDOR'):
        # Reports are support messages, not a request to cancel or modify an order.
        if data.accion != 'REGISTRAR':
            raise AppError('Envía una respuesta al reporte.')
        p = i.pedido
        destinatario = p.compra.id_usuario if i.tipo == 'REPORTE_COMPRADOR' else p.vendedor.id_usuario
        notif.notificar(db, destinatario, 'RESPUESTA_REPORTE',
                        texto,
                        id_compra=p.id_compra, id_pedido=p.id_pedido)
        if i.tipo == 'REPORTE_COMPRADOR':
            # Keep the notification short; the authorized detail endpoint provides the full report.
            notif.notificar(db, p.vendedor.id_usuario, 'REPORTE_RESUELTO',
                            f'Reporte #{i.id_incidencia} · Pedido #{p.id_pedido}. Un cliente reportó un problema y ya recibió una respuesta.',
                            id_compra=p.id_compra, id_pedido=p.id_pedido)
    try:
        resultado = pedido_service.resolver_incidencia(db, admin, id_incidencia, data.accion, texto, data.horas_prorroga)
    except Exception:
        db.rollback()
        raise
    return _con_contexto(resultado)
