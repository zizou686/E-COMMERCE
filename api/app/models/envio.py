from sqlalchemy import Column, Integer, String, Date, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

SIM_ENVIADO = "ENVIADO"
SIM_EN_TRANSITO = "EN_TRANSITO"
SIM_EN_RUTA = "EN_RUTA_ENTREGA"
SIM_ENTREGADO = "ENTREGADO"
ORDEN_SIMULADOR = {SIM_ENVIADO: 0, SIM_EN_TRANSITO: 1, SIM_EN_RUTA: 2, SIM_ENTREGADO: 3}


class Envio(Base):
    __tablename__ = "envios"
    id_envio = Column(Integer, primary_key=True, autoincrement=True)
    id_pedido = Column(Integer, ForeignKey("pedidos.id_pedido"), unique=True, nullable=False)
    id_envio_externo = Column(String(100), index=True)
    id_direccion_origen = Column(Integer, ForeignKey("direcciones.id_direccion"))
    id_ruta = Column(Integer, ForeignKey("rutas_postales.id_ruta"))
    tipo_envio = Column(String(30), nullable=False, default="ESTANDAR")
    codigo_postal_origen = Column(String(5), nullable=False)
    codigo_postal_destino = Column(String(5), nullable=False)
    dias_estimados = Column(Integer)
    fecha_envio = Column(DateTime)
    fecha_estimada_entrega = Column(Date)
    fecha_entrega_real = Column(DateTime)
    estado = Column(String(30), nullable=False, default=SIM_ENVIADO)
    pedido = relationship("Pedido", back_populates="envio")
