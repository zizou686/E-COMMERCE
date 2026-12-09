from sqlalchemy import Column, Integer, String, Text, DateTime, Table, ForeignKey
from app.config import ahora
from app.database import Base

intereses_usuario = Table(
    "intereses_usuario", Base.metadata,
    Column("id_usuario", Integer, ForeignKey("usuarios.id_usuario"), primary_key=True),
    Column("id_categoria", Integer, ForeignKey("categorias.id_categoria"), primary_key=True),
    Column("fecha_seleccion", DateTime, nullable=False, default=ahora),
)

productos_categorias = Table(
    "productos_categorias", Base.metadata,
    Column("id_producto", Integer, ForeignKey("productos.id_producto"), primary_key=True),
    Column("id_categoria", Integer, ForeignKey("categorias.id_categoria"), primary_key=True),
)


class Categoria(Base):
    __tablename__ = "categorias"
    id_categoria = Column(Integer, primary_key=True, autoincrement=True)
    nombre = Column(String(100), unique=True, nullable=False)
    descripcion = Column(Text)
    estado = Column(String(20), nullable=False, default="ACTIVO")
