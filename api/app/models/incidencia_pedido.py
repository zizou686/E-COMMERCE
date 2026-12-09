from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base

INCUMPLIMIENTO_ENVIO = "INCUMPLIMIENTO_ENVIO"
ERROR_INTEGRACION = "ERROR_INTEGRACION"
ABIERTA = "ABIERTA"
RESUELTA = "RESUELTA"


class IncidenciaPedido(Base):
    __tablename__ = "incidencias_pedido"
    id_incidencia = Column(Integer, primary_key=True, autoincrement=True)
    id_pedido = Column(Integer, ForeignKey("pedidos.id_pedido"), nullable=False, index=True)
    tipo = Column(String(50), nullable=False)
    descripcion = Column(Text, nullable=False)
    estado = Column(String(30), nullable=False, default=ABIERTA)
    fecha_creacion = Column(DateTime, nullable=False, default=ahora)
    fecha_resolucion = Column(DateTime)
    accion_resolucion = Column(String(40))
    resolucion = Column(Text)
    id_usuario_resolutor = Column(Integer, ForeignKey("usuarios.id_usuario"))
    pedido = relationship("Pedido", back_populates="incidencias")
