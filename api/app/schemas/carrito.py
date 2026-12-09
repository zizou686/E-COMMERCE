from pydantic import BaseModel, Field


class ItemIn(BaseModel):
    id_producto: int
    cantidad: int = Field(ge=1, le=999)


class ItemUpdate(BaseModel):
    cantidad: int = Field(ge=1, le=999)


class CarritoItemOut(BaseModel):
    id_producto: int
    nombre: str
    precio_unitario: float
    cantidad: int
    subtotal: float
    stock: int
    disponible: bool


class CarritoOut(BaseModel):
    items: list[CarritoItemOut]
    total: float
    advertencias: list[str]
