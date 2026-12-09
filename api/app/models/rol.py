from sqlalchemy import Column, Integer, String, Table, ForeignKey
from sqlalchemy.orm import relationship
from app.database import Base

COMPRADOR = "COMPRADOR"
VENDEDOR = "VENDEDOR"
ADMINISTRADOR = "ADMINISTRADOR"
ROLES = (COMPRADOR, VENDEDOR, ADMINISTRADOR)

usuarios_roles = Table(
    "usuarios_roles", Base.metadata,
    Column("id_usuario", Integer, ForeignKey("usuarios.id_usuario"), primary_key=True),
    Column("id_rol", Integer, ForeignKey("roles.id_rol"), primary_key=True),
)


class Rol(Base):
    __tablename__ = "roles"
    id_rol = Column(Integer, primary_key=True, autoincrement=True)
    nombre = Column(String(30), unique=True, nullable=False)
    usuarios = relationship("Usuario", secondary=usuarios_roles, back_populates="roles")
