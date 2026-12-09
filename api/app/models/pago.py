from sqlalchemy import Column, Integer, String, Numeric, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base


class Pago(Base):
    __tablename__ = "pagos"
    id_pago = Column(Integer, primary_key=True, autoincrement=True)
    id_compra = Column(Integer, ForeignKey("compras.id_compra"), nullable=False, index=True)
    importe = Column(Numeric(12, 2), nullable=False)
    metodo_pago = Column(String(40), nullable=False)
    estado = Column(String(30), nullable=False, default="PENDIENTE")
    referencia_pago = Column(String(150), unique=True)
    fecha_pago = Column(DateTime)
    fecha_registro = Column(DateTime, nullable=False, default=ahora)
    compra = relationship("Compra", back_populates="pagos")
