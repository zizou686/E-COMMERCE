from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base

PENDIENTE_ENTREGA = "PENDIENTE_ENTREGA"
EN_PREPARACION = "EN_PREPARACION"
LISTO_PARA_ENVIO = "LISTO_PARA_ENVIO"
ENVIADO = "ENVIADO"
ENTREGADO = "ENTREGADO"
CANCELADO = "CANCELADO"

TRANSICIONES = {
    PENDIENTE_ENTREGA: {EN_PREPARACION, CANCELADO},
    EN_PREPARACION: {LISTO_PARA_ENVIO, CANCELADO},
    LISTO_PARA_ENVIO: {ENVIADO, CANCELADO},
    ENVIADO: {ENTREGADO},
    ENTREGADO: set(),
    CANCELADO: set(),
}
ESTADOS_PREVIOS_ENVIO = (PENDIENTE_ENTREGA, EN_PREPARACION, LISTO_PARA_ENVIO)


class Pedido(Base):
    __tablename__ = "pedidos"
    __table_args__ = (Index("ux_pedidos_compra_vendedor", "id_compra", "id_vendedor", unique=True),)
    id_pedido = Column(Integer, primary_key=True, autoincrement=True)
    id_compra = Column(Integer, ForeignKey("compras.id_compra"), nullable=False)
    id_vendedor = Column(Integer, ForeignKey("vendedores.id_vendedor"), nullable=False, index=True)
    estado = Column(String(30), nullable=False, default=PENDIENTE_ENTREGA)
    fecha_pago = Column(DateTime)
    fecha_limite_envio = Column(DateTime)
    fecha_creacion = Column(DateTime, nullable=False, default=ahora)
    fecha_actualizacion = Column(DateTime, onupdate=ahora)

    compra = relationship("Compra", back_populates="pedidos", lazy="selectin")
    vendedor = relationship("Vendedor", lazy="selectin")
    detalles = relationship("DetallePedido", back_populates="pedido", lazy="selectin")
    envio = relationship("Envio", uselist=False, back_populates="pedido", lazy="selectin")
    historial = relationship("HistorialEstadoPedido", back_populates="pedido", order_by="HistorialEstadoPedido.id_historial")
    incidencias = relationship("IncidenciaPedido", back_populates="pedido", lazy="selectin")

    @property
    def total(self):
        return sum((d.cantidad * d.precio_unitario for d in self.detalles), 0)
