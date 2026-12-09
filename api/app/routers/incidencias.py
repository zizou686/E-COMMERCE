from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.incidencia import IncidenciaOut, IncidenciaPatch
from app.services import pedido_service
from app.utils.http import Paginacion
from app.utils.permisos import admin_actual

router = APIRouter(prefix="/incidencias", tags=["incidencias"], dependencies=[Depends(admin_actual)])


def _con_contexto(i) -> IncidenciaOut:
    out = IncidenciaOut.model_validate(i)
    out.contexto = pedido_service.contexto_incidencia(i)
    return out


@router.get("", response_model=list[IncidenciaOut], name="listar_incidencias",
            summary="Listar incidencias",
            description="Ej.: incumplimientos de envío abiertos → `?tipo=INCUMPLIMIENTO_ENVIO&estado=ABIERTA`; "
                        "errores de integración con la paquetería → `?tipo=ERROR_INTEGRACION&estado=ABIERTA`.")
def listar(estado: str | None = None, tipo: str | None = None, id_pedido: int | None = None,
           p: Paginacion = Depends(), db: Session = Depends(get_db)):
    return [_con_contexto(i) for i in pedido_service.listar_incidencias(db, estado, tipo, id_pedido, p.limit, p.offset)]


@router.get("/{id_incidencia}", response_model=IncidenciaOut, name="obtener_incidencia")
def obtener(id_incidencia: int, db: Session = Depends(get_db)):
    return _con_contexto(pedido_service.obtener_incidencia(db, id_incidencia))


@router.patch("/{id_incidencia}", response_model=IncidenciaOut, summary="Resolver una incidencia")
def resolver(id_incidencia: int, data: IncidenciaPatch, admin: Usuario = Depends(admin_actual),
             db: Session = Depends(get_db)):
    i = pedido_service.resolver_incidencia(db, admin, id_incidencia, data.accion, data.resolucion, data.horas_prorroga)
    return _con_contexto(i)
