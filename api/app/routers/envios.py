import hmac

from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.envio import EnvioOut, SimuladorEstadoIn
from app.schemas.pedido import PedidoOut
from app.services import envio_service as svc, pedido_service
from app.utils.excepciones import NoAutorizado
from app.utils.permisos import vendedor_actual, vendedor_usuario_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/envios", tags=["envios"])


def _api_key(x_api_key: str | None = Header(default=None)):
    if not x_api_key or not hmac.compare_digest(x_api_key, config.SIMULADOR_API_KEY):
        raise NoAutorizado("Origen de la notificación no autorizado")


@router.post("/pedidos/{id_pedido}/marcar-enviado", response_model=PedidoOut)
def marcar_enviado(id_pedido: int, u: Usuario = Depends(vendedor_usuario_actual), v: Vendedor = Depends(vendedor_actual),
                   db: Session = Depends(get_db)):
    return pedido_service.serializar(svc.marcar_enviado(db, v, u, id_pedido))


@router.get("/pedidos/{id_pedido}", response_model=EnvioOut)
def seguimiento(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.obtener_envio_autorizado(db, u, id_pedido)


@router.post("/simulador/estado", dependencies=[Depends(_api_key)])
def estado_simulador(data: SimuladorEstadoIn, db: Session = Depends(get_db)):
    return svc.recibir_estado_simulador(db, data.pedido_id, data.envio_id, data.estado)
