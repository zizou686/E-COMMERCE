from datetime import datetime
from decimal import Decimal
from typing import Literal
from pydantic import BaseModel, Field, model_validator
from app.schemas.usuario import CategoriaOut


class ProductoBase(BaseModel):
    nombre: str = Field(min_length=1, max_length=150)
    descripcion: str | None = None
    precio: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    stock: int = Field(default=0, ge=0)
    stock_minimo: int = Field(default=0, ge=0)
    edad_minima: int | None = Field(default=None, ge=0, le=120)
    edad_maxima: int | None = Field(default=None, ge=0, le=120)
    publico_objetivo: str | None = Field(default=None, max_length=100)
    categorias: list[int] = Field(default_factory=list)
    etiquetas: list[str] = Field(default_factory=list)
    imagenes: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _edades(self):
        if self.edad_minima is not None and self.edad_maxima is not None and self.edad_minima > self.edad_maxima:
            raise ValueError("edad_minima no puede ser mayor que edad_maxima")
        return self


class ProductoCreate(ProductoBase):
    pass


class ProductoUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=150)
    descripcion: str | None = None
    precio: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    stock: int | None = Field(default=None, ge=0)
    stock_minimo: int | None = Field(default=None, ge=0)
    edad_minima: int | None = Field(default=None, ge=0, le=120)
    edad_maxima: int | None = Field(default=None, ge=0, le=120)
    publico_objetivo: str | None = None
    categorias: list[int] | None = None
    etiquetas: list[str] | None = None
    imagenes: list[str] | None = None


class StockIn(BaseModel):
    stock: int = Field(ge=0)
    stock_minimo: int | None = Field(default=None, ge=0)


class RevisionIn(BaseModel):
    motivo: str | None = None


class ProductoOut(BaseModel):
    id_producto: int
    id_vendedor: int
    nombre_tienda: str | None = None
    nombre: str
    descripcion: str | None
    precio: float
    stock: int
    stock_minimo: int
    edad_minima: int | None
    edad_maxima: int | None
    publico_objetivo: str | None
    categorias: list[CategoriaOut]
    etiquetas: list[str]
    imagenes: list[str]
    estado: str
    disponible: bool
    motivo_rechazo: str | None = None
    compatibilidad: float | None = None
    fecha_creacion: datetime


class ProductoPatch(ProductoUpdate):
    """PATCH /productos/{id}: edición parcial de campos O cambio de estado (no ambos a la vez)."""
    estado: Literal["BORRADOR", "PENDIENTE_REVISION", "ACTIVO", "AGOTADO", "INACTIVO", "RECHAZADO"] | None = None
    motivo_rechazo: str | None = None
