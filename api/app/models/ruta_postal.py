from sqlalchemy import Column, Integer, Boolean, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from app.database import Base


class RutaPostal(Base):
    __tablename__ = "rutas_postales"
    __table_args__ = (UniqueConstraint("id_prefijo_origen", "id_prefijo_destino"),)
    id_ruta = Column(Integer, primary_key=True, autoincrement=True)
    id_prefijo_origen = Column(Integer, ForeignKey("prefijos_postales.id_prefijo"), nullable=False)
    id_prefijo_destino = Column(Integer, ForeignKey("prefijos_postales.id_prefijo"), nullable=False)
    dias_estimados = Column(Integer, nullable=False)
    activa = Column(Boolean, nullable=False, default=True)
    prefijo_origen = relationship("PrefijoPostal", foreign_keys=[id_prefijo_origen], lazy="selectin")
    prefijo_destino = relationship("PrefijoPostal", foreign_keys=[id_prefijo_destino], lazy="selectin")
