from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.services import pedido_service
from app.utils.permisos import admin_actual

router = APIRouter(prefix="/plazos", tags=["plazos"], dependencies=[Depends(admin_actual)])


@router.post("/evaluaciones", response_model=dict[str, Any], status_code=200,
             summary="Ejecutar una evaluación de plazos de envío",
             description="Recurso de tipo 'controlador': dispara la revisión que también corre en segundo plano "
                         "(registra incumplimientos y envía recordatorios). Responde 200 con el resumen de la "
                         "ejecución porque las ejecuciones no se almacenan como recurso consultable.")
def evaluar(db: Session = Depends(get_db)):
    return pedido_service.procesar_plazos(db)
