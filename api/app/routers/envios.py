"""Vista de supervisión de envíos (solo lectura). El envío de UN pedido vive en /pedidos/{id}/envio."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.envio import EnvioOut
from app.services import envio_service
from app.utils.http import Paginacion
from app.utils.permisos import admin_actual

router = APIRouter(prefix="/envios", tags=["envios"], dependencies=[Depends(admin_actual)])


@router.get("", response_model=list[EnvioOut], summary="Listar envíos (admin)")
def listar(estado: str | None = None,
           retrasados: bool = Query(False, description="Solo envíos sin entregar cuya fecha estimada ya pasó"),
           p: Paginacion = Depends(), db: Session = Depends(get_db)):
    return envio_service.listar_envios(db, estado, retrasados, p.limit, p.offset)
