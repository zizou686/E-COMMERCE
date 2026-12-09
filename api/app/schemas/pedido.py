from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field
from app.schemas.envio import EnvioOut


class CheckoutIn(BaseModel):
    id_direccion: int


class PagarIn(BaseModel):
    metodo_pago: str
    referencia_pago: str | None = Field(default=None, max_length=150)


class CompraOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_compra: int
    id_usuario: int
    calle_entrega: str
    numero_exterior_entrega: str | None
    colonia_entrega: str | None
    municipio_entrega: str
    estado_entrega: str
    codigo_postal_entrega: str
    total: float
    estado_pago: str
    fecha_compra: datetime


class PagoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_pago: int
    id_compra: int
    importe: float
    metodo_pago: str
    estado: str
    referencia_pago: str | None
    fecha_pago: datetime | None


class DetalleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_producto: int
    nombre_producto_compra: str
    cantidad: int
    precio_unitario: float
    subtotal: float | None = None


class HistorialOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_historial: int
    id_pedido: int
    id_usuario_responsable: int | None
    estado_anterior: str | None
    estado_nuevo: str
    origen_cambio: str
    detalle: str | None
    fecha_cambio: datetime


class PedidoResumenOut(BaseModel):
    id_pedido: int
    id_compra: int
    id_vendedor: int
    cliente: str | None = None
    fecha: datetime
    total: float
    estado: str
    incumplimiento_envio: bool = False


class PedidoOut(PedidoResumenOut):
    id_usuario_comprador: int
    tienda: str | None = None
    fecha_pago: datetime | None
    fecha_limite_envio: datetime | None
    fecha_actualizacion: datetime | None
    direccion_entrega: dict[str, Any]
    codigo_postal_destino: str
    detalles: list[DetalleOut]
    envio: EnvioOut | None = None


class PagoResultadoOut(BaseModel):
    compra: CompraOut
    pago: PagoOut
    pedidos: list[PedidoResumenOut]


class PedidoPatch(BaseModel):
    """PATCH /pedidos/{id}: transición de estado solicitada por el vendedor."""
    estado: Literal["PENDIENTE_ENTREGA", "EN_PREPARACION", "LISTO_PARA_ENVIO", "ENVIADO", "ENTREGADO", "CANCELADO"]
