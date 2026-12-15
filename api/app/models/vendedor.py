from sqlalchemy import Column, Integer, String, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


ESTADOS_SOLICITUD = frozenset({"PENDIENTE", "RECHAZADO"})


class Vendedor(Base):
    __tablename__ = "vendedores"
    id_vendedor = Column(Integer, primary_key=True, autoincrement=True)
    id_usuario = Column(Integer, ForeignKey("usuarios.id_usuario"), unique=True, nullable=False)
    nombre_tienda = Column(String(120), nullable=False)
    descripcion = Column(Text)
    estado = Column(String(20), nullable=False, default="ACTIVO")

    usuario = relationship("Usuario", back_populates="vendedor")
    productos = relationship("Producto", back_populates="vendedor")
