from sqlalchemy import Column, Integer, String, Text, Numeric, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base

BORRADOR = "BORRADOR"
PENDIENTE_REVISION = "PENDIENTE_REVISION"
ACTIVO = "ACTIVO"
AGOTADO = "AGOTADO"
INACTIVO = "INACTIVO"
RECHAZADO = "RECHAZADO"


class Producto(Base):
    __tablename__ = "productos"
    id_producto = Column(Integer, primary_key=True, autoincrement=True)
    id_vendedor = Column(Integer, ForeignKey("vendedores.id_vendedor"), nullable=False, index=True)
    nombre = Column(String(150), nullable=False)
    descripcion = Column(Text)
    precio = Column(Numeric(10, 2), nullable=False)
    stock = Column(Integer, nullable=False, default=0)
    stock_minimo = Column(Integer, nullable=False, default=0)
    edad_minima = Column(Integer)
    edad_maxima = Column(Integer)
    publico_objetivo = Column(String(100))
    etiquetas = Column(JSON, nullable=False, default=list)
    imagenes = Column(JSON, nullable=False, default=list)
    motivo_rechazo = Column(Text)
    estado = Column(String(20), nullable=False, default=BORRADOR)
    fecha_creacion = Column(DateTime, nullable=False, default=ahora)
    fecha_actualizacion = Column(DateTime, onupdate=ahora)

    vendedor = relationship("Vendedor", back_populates="productos", lazy="selectin")
    categorias = relationship("Categoria", secondary="productos_categorias", lazy="selectin")
