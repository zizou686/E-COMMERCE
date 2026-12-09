from sqlalchemy import Column, Integer, String, Boolean, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base


class Direccion(Base):
    __tablename__ = "direcciones"
    id_direccion = Column(Integer, primary_key=True, autoincrement=True)
    id_usuario = Column(Integer, ForeignKey("usuarios.id_usuario"), nullable=False, index=True)
    nombre_direccion = Column(String(60))
    calle = Column(String(150), nullable=False)
    numero_exterior = Column(String(20))
    numero_interior = Column(String(20))
    colonia = Column(String(100))
    municipio = Column(String(100), nullable=False)
    estado = Column(String(100), nullable=False)
    codigo_postal = Column(String(5), nullable=False)
    es_principal = Column(Boolean, nullable=False, default=False)
    estado_direccion = Column(String(20), nullable=False, default="ACTIVA")
    usuario = relationship("Usuario", back_populates="direcciones")
