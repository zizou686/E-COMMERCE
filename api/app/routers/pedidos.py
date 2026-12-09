from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.pedido import EN_PREPARACION, ENVIADO, LISTO_PARA_ENVIO
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.envio import EnvioOut
from app.schemas.pedido import HistorialOut, PedidoOut, PedidoPatch, PedidoResumenOut
from app.services import envio_service, pedido_service as svc
from app.utils.excepciones import Conflicto
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import es_admin, vendedor_actual, vendedor_de, vendedor_usuario_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/pedidos", tags=["pedidos"])


@router.get("", response_model=list[PedidoResumenOut], name="listar_pedidos",
            summary="Listar pedidos según mi rol",
            description="Una sola colección: el comprador ve sus pedidos, el vendedor los que debe surtir y el "
                        "administrador todos. Los filtros solo reducen el resultado dentro de lo que cada rol puede ver.")
def listar(estado: str | None = None, id_vendedor: int | None = None, id_compra: int | None = None,
           p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    if not es_admin(u) and "VENDEDOR" in u.nombres_roles:
        vendedor_de(u)  # 403 si la cuenta de vendedor no está activa
    return [svc.resumen(x) for x in svc.listar_visibles(db, u, estado, id_vendedor, id_compra, p.limit, p.offset)]


@router.get("/{id_pedido}", response_model=PedidoOut, name="obtener_pedido")
def obtener(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_autorizado(db, id_pedido, u))


@router.patch("/{id_pedido}", response_model=PedidoOut, summary="Avanzar el estado del pedido (vendedor)",
              description="Estados que el vendedor puede establecer: EN_PREPARACION y LISTO_PARA_ENVIO. "
                          "ENVIADO se obtiene creando el envío (POST /pedidos/{id}/envio); ENTREGADO lo informa la "
                          "paquetería por webhook; CANCELADO lo decide el administrador al resolver una incidencia.")
def modificar(id_pedido: int, data: PedidoPatch, u: Usuario = Depends(vendedor_usuario_actual),
              v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    acciones = {EN_PREPARACION: svc.iniciar_preparacion, LISTO_PARA_ENVIO: svc.marcar_listo}
    if data.estado == ENVIADO:
        raise Conflicto("El envío se registra creando el recurso: POST /api/v1/pedidos/{id_pedido}/envio")
    if data.estado not in acciones:
        raise Conflicto(f"El vendedor no puede establecer el estado {data.estado}")
    return svc.serializar(acciones[data.estado](db, v, u, id_pedido))


@router.get("/{id_pedido}/historial", response_model=list[HistorialOut])
def historial(id_pedido: int, p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual),
              db: Session = Depends(get_db)):
    return p.rebanar(list(svc.obtener_autorizado(db, id_pedido, u).historial))


@router.post("/{id_pedido}/envio", response_model=EnvioOut, status_code=201, name="crear_envio",
             summary="Registrar el envío del pedido (vendedor)",
             description="Crea el envío en la paquetería y mueve el pedido a ENVIADO. Requiere estado LISTO_PARA_ENVIO; "
                         "responde 409 si ya existe un envío y 502 si la paquetería no responde.")
def crear_envio(id_pedido: int, request: Request, response: Response, u: Usuario = Depends(vendedor_usuario_actual),
                v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    pedido = envio_service.marcar_enviado(db, v, u, id_pedido)
    establecer_location(request, response, "obtener_envio", id_pedido=id_pedido)
    return pedido.envio


@router.get("/{id_pedido}/envio", response_model=EnvioOut, name="obtener_envio", summary="Seguimiento del envío")
def obtener_envio(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return envio_service.obtener_envio_autorizado(db, u, id_pedido)
