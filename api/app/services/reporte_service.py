from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.incidencia_pedido import ABIERTA
from app.models.pago import Pago
from app.models.pedido import Pedido
from app.models.producto import Producto
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.services import pedido_service


def resumen_general(db: Session) -> dict:
    def conteo(col):
        return {k: n for k, n in db.execute(select(col, func.count()).group_by(col)).all()}
    return {
        "usuarios": db.scalar(select(func.count(Usuario.id_usuario))),
        "vendedores_por_estado": conteo(Vendedor.estado),
        "productos_por_estado": conteo(Producto.estado),
        "pedidos_por_estado": conteo(Pedido.estado),
        "incidencias_abiertas": len(pedido_service.listar_incidencias(db, ABIERTA)),
        "ingresos_confirmados": float(db.scalar(select(func.coalesce(func.sum(Pago.importe), 0)).where(Pago.estado == "CONFIRMADO")) or 0),
    }
