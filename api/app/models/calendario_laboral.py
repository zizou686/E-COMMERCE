from sqlalchemy import Column, Date, String, Boolean
from app.database import Base


class CalendarioLaboral(Base):
    __tablename__ = "calendario_laboral"
    fecha = Column(Date, primary_key=True)
    es_laboral = Column(Boolean, nullable=False, default=False)
    descripcion = Column(String(150))
