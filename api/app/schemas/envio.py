from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field


class EnvioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_envio: int
    id_pedido: int
    id_envio_externo: str | None
    tipo_envio: str
    codigo_postal_origen: str
    codigo_postal_destino: str
    dias_estimados: int | None
    fecha_envio: datetime | None
    fecha_estimada_entrega: date | None
    fecha_entrega_real: datetime | None
    estado: str


class SimuladorEstadoIn(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    pedido_id: int = Field(alias="pedidoId")
    envio_id: str = Field(alias="envioId")
    estado: str


class PrefijoIn(BaseModel):
    prefijo: str = Field(pattern=r"^\d{3}$")
    descripcion: str | None = None
    activo: bool = True


class PrefijoOut(PrefijoIn):
    model_config = ConfigDict(from_attributes=True)
    id_prefijo: int


class RutaIn(BaseModel):
    prefijo_origen: str = Field(pattern=r"^\d{3}$")
    prefijo_destino: str = Field(pattern=r"^\d{3}$")
    dias_estimados: int = Field(ge=0, le=60)
    activa: bool = True


class RutaOut(BaseModel):
    id_ruta: int
    prefijo_origen: str
    prefijo_destino: str
    dias_estimados: int
    activa: bool


class CalendarioIn(BaseModel):
    fecha: date
    es_laboral: bool
    descripcion: str | None = None


class RutaPatch(BaseModel):
    dias_estimados: int | None = Field(default=None, ge=0, le=60)
    activa: bool | None = None


class CalendarioPut(BaseModel):
    es_laboral: bool
    descripcion: str | None = Field(default=None, max_length=150)


class CalendarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    fecha: date
    es_laboral: bool
    descripcion: str | None = None
