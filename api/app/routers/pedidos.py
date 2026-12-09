from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.pedido import HistorialOut, PagarIn, PagoResultadoOut, PedidoOut, PedidoResumenOut
from app.services import pedido_service as svc
from app.utils.permisos import comprador_actual, vendedor_actual, vendedor_usuario_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/pedidos", tags=["pedidos"])


@router.post("/compras/{id_compra}/pagar", response_model=PagoResultadoOut)
def pagar(id_compra: int, data: PagarIn, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    compra, pago, pedidos = svc.pagar(db, u, id_compra, data.metodo_pago, data.referencia_pago)
    return {"compra": compra, "pago": pago, "pedidos": [svc.resumen(p) for p in pedidos]}


@router.get("/mis-pedidos", response_model=list[PedidoResumenOut])
def mis_pedidos(estado: str | None = None, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return [svc.resumen(p) for p in svc.listar_comprador(db, u, estado)]


@router.get("/vendedor", response_model=list[PedidoResumenOut])
def pedidos_vendedor(estado: str | None = None, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return [svc.resumen(p) for p in svc.listar_vendedor(db, v, estado)]


@router.get("/vendedor/estadisticas")
def estadisticas(v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.estadisticas_vendedor(db, v)


@router.get("/{id_pedido}", response_model=PedidoOut)
def detalle(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_autorizado(db, id_pedido, u))


@router.get("/{id_pedido}/historial", response_model=list[HistorialOut])
def historial(id_pedido: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.obtener_autorizado(db, id_pedido, u).historial


@router.post("/{id_pedido}/preparar", response_model=PedidoOut)
def preparar(id_pedido: int, u: Usuario = Depends(vendedor_usuario_actual), v: Vendedor = Depends(vendedor_actual),
             db: Session = Depends(get_db)):
    return svc.serializar(svc.iniciar_preparacion(db, v, u, id_pedido))


@router.post("/{id_pedido}/listo-envio", response_model=PedidoOut)
def listo(id_pedido: int, u: Usuario = Depends(vendedor_usuario_actual), v: Vendedor = Depends(vendedor_actual),
          db: Session = Depends(get_db)):
    return svc.serializar(svc.marcar_listo(db, v, u, id_pedido))
