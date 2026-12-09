from sqlalchemy import Column, Integer, String, DateTime, JSON
from sqlalchemy.orm import relationship
from app.config import ahora
from app.database import Base


class Usuario(Base):
    __tablename__ = "usuarios"
    id_usuario = Column(Integer, primary_key=True, autoincrement=True)
    nombre = Column(String(100), nullable=False)
    apellidos = Column(String(100))
    correo = Column(String(150), unique=True, nullable=False, index=True)
    contrasena_hash = Column(String(255), nullable=False)
    edad = Column(Integer)
    estado = Column(String(20), nullable=False, default="ACTIVO")
    preferencias_interfaz = Column(JSON, nullable=False, default=dict)
    fecha_creacion = Column(DateTime, nullable=False, default=ahora)
    fecha_actualizacion = Column(DateTime, onupdate=ahora)

    roles = relationship("Rol", secondary="usuarios_roles", back_populates="usuarios", lazy="selectin")
    vendedor = relationship("Vendedor", uselist=False, back_populates="usuario", lazy="selectin")
    intereses = relationship("Categoria", secondary="intereses_usuario", lazy="selectin")
    direcciones = relationship("Direccion", back_populates="usuario")

    @property
    def nombres_roles(self):
        return [r.nombre for r in self.roles]
