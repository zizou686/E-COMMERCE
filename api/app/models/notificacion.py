from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from app.config import ahora
from app.database import Base


class Notificacion(Base):
    __tablename__ = "notificaciones"
    id_notificacion = Column(Integer, primary_key=True, autoincrement=True)
    id_usuario = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=False, index=True)
    id_compra = Column(Integer, ForeignKey("compras.id_compra"))
    id_pedido = Column(Integer, ForeignKey("pedidos.id_pedido"))
    tipo = Column(String(50), nullable=False)
    mensaje = Column(String(500), nullable=False)
    fecha_creacion = Column(DateTime, nullable=False, default=ahora)
    fecha_lectura = Column(DateTime)
    leida = Column(Boolean, nullable=False, default=False)
