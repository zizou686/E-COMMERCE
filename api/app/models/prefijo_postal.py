from sqlalchemy import Column, Integer, String, Boolean
from app.database import Base


class PrefijoPostal(Base):
    __tablename__ = "prefijos_postales"
    id_prefijo = Column(Integer, primary_key=True, autoincrement=True)
    prefijo = Column(String(3), unique=True, nullable=False)
    descripcion = Column(String(150))
    activo = Column(Boolean, nullable=False, default=True)
