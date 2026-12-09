from sqlalchemy import Column, Integer, String, Numeric, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base


class Compra(Base):
    __tablename__ = "compras"
    id_compra = Column(Integer, primary_key=True, autoincrement=True)
    id_usuario = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=False, index=True)
    id_direccion = Column(Integer, ForeignKey("direcciones.id_direccion"))
    calle_entrega = Column(String(150), nullable=False)
    numero_exterior_entrega = Column(String(20))
    colonia_entrega = Column(String(100))
    municipio_entrega = Column(String(100), nullable=False)
    estado_entrega = Column(String(100), nullable=False)
    codigo_postal_entrega = Column(String(5), nullable=False)
    total = Column(Numeric(12, 2), nullable=False)
    estado_pago = Column(String(30), nullable=False, default="PENDIENTE")
    fecha_compra = Column(DateTime, nullable=False, default=ahora)

    usuario = relationship("Usuario", lazy="selectin")
    pedidos = relationship("Pedido", back_populates="compra")
    pagos = relationship("Pago", back_populates="compra")
