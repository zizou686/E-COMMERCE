from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field


class IncidenciaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_incidencia: int
    id_pedido: int
    tipo: str
    descripcion: str
    estado: str
    fecha_creacion: datetime
    fecha_resolucion: datetime | None
    accion_resolucion: str | None
    resolucion: str | None
    id_usuario_resolutor: int | None
    contexto: dict[str, Any] | None = None


class ResolverIncidenciaIn(BaseModel):
    accion: Literal["NOTIFICAR_VENDEDOR", "PRORROGA", "CANCELAR_PEDIDO", "REGISTRAR"]
    resolucion: str = Field(min_length=1)
    horas_prorroga: int | None = Field(default=None, ge=1, le=720)


class IncidenciaPatch(BaseModel):
    """PATCH /incidencias/{id}: resolver una incidencia abierta."""
    estado: Literal["RESUELTA"]
    accion: Literal["NOTIFICAR_VENDEDOR", "PRORROGA", "CANCELAR_PEDIDO", "REGISTRAR"]
    resolucion: str = Field(min_length=1)
    horas_prorroga: int | None = Field(default=None, ge=1, le=720)
