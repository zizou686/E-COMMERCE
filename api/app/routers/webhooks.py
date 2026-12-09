"""Endpoints de entrada para sistemas externos (no los usa ningún usuario final)."""
import hmac
from typing import Any

from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.schemas.envio import SimuladorEstadoIn
from app.services import envio_service
from app.utils.excepciones import NoAutorizado

router = APIRouter(prefix="/webhooks", tags=["webhooks"])


def _api_key(x_api_key: str | None = Header(default=None)):
    if not x_api_key or not hmac.compare_digest(x_api_key, config.SIMULADOR_API_KEY):
        raise NoAutorizado("Origen de la notificación no autorizado")


@router.post("/envios", response_model=dict[str, Any], dependencies=[Depends(_api_key)],
             summary="Notificación de estado de envío enviada por la paquetería",
             description="Autenticada con la cabecera `X-API-Key`. Es idempotente: un evento repetido se registra "
                         "como duplicado y responde 200 con `duplicado: true`.")
def notificacion_envio(data: SimuladorEstadoIn, db: Session = Depends(get_db)):
    return envio_service.recibir_estado_simulador(db, data.pedido_id, data.envio_id, data.estado)
