from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services import reporte_service
from app.utils.permisos import admin_actual

router = APIRouter(prefix="/reportes", tags=["reportes"], dependencies=[Depends(admin_actual)])


@router.get("/resumen", response_model=dict[str, Any], summary="Resumen general de la plataforma")
def resumen(db: Session = Depends(get_db)):
    return reporte_service.resumen_general(db)
