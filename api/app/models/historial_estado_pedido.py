from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base


class HistorialEstadoPedido(Base):
    __tablename__ = "historial_estados_pedido"
    id_historial = Column(Integer, primary_key=True, autoincrement=True)
    id_pedido = Column(Integer, ForeignKey("pedidos.id_pedido"), nullable=False, index=True)
    id_usuario_responsable = Column(Integer, ForeignKey("usuarios.id_usuario"))
    estado_anterior = Column(String(30))
    estado_nuevo = Column(String(30), nullable=False)
    origen_cambio = Column(String(30), nullable=False)
    detalle = Column(Text)
    fecha_cambio = Column(DateTime, nullable=False, default=ahora)
    pedido = relationship("Pedido", back_populates="historial")
