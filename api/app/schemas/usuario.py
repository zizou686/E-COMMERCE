from datetime import datetime
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from typing import Annotated


class CategoriaOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_categoria: int
    nombre: str
    descripcion: str | None = None
    estado: str


class CategoriaIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    descripcion: str | None = None


class UsuarioOut(BaseModel):
    id_usuario: int
    nombre: str
    apellidos: str | None
    correo: str
    edad: int | None
    estado: str
    roles: list[str]
    perfil_adaptacion: dict[str, Any]
    preferencias_interfaz: dict[str, Any]
    intereses: list[CategoriaOut]
    vendedor: dict[str, Any] | None = None


class UsuarioUpdate(BaseModel):
    nombre: str | None = Field(default=None, min_length=1, max_length=100)
    apellidos: str | None = Field(default=None, max_length=100)
    edad: int | None = Field(default=None, ge=1, le=120)
    contrasena: str | None = Field(default=None, min_length=8, max_length=128)


class InteresesIn(BaseModel):
    categorias: list[int] = Field(max_length=6)


class PreferenciasIn(BaseModel):
    preferencias: dict[str, Any]


class DireccionIn(BaseModel):
    nombre_direccion: str | None = Field(default=None, max_length=60)
    calle: str = Field(min_length=1, max_length=150)
    numero_exterior: str | None = Field(default=None, max_length=20)
    numero_interior: str | None = Field(default=None, max_length=20)
    colonia: str | None = Field(default=None, max_length=100)
    municipio: str = Field(min_length=1, max_length=100)
    estado: str = Field(min_length=1, max_length=100)
    codigo_postal: str = Field(pattern=r"^\d{5}$")
    es_principal: bool = False


class DireccionOut(DireccionIn):
    model_config = ConfigDict(from_attributes=True)
    id_direccion: int
    estado_direccion: str


class NotificacionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id_notificacion: int
    id_compra: int | None
    id_pedido: int | None
    tipo: str
    mensaje: str
    fecha_creacion: datetime
    fecha_lectura: datetime | None
    leida: bool


class VendedorCreate(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellidos: str | None = None
    correo: EmailStr
    contrasena: str = Field(min_length=8, max_length=128)
    edad: int | None = Field(default=None, ge=18, le=120)
    nombre_tienda: str = Field(min_length=1, max_length=120)
    descripcion: str | None = None


class SolicitudVendedorIn(BaseModel):
    """Registro público: el solicitante no decide su rol ni su estado."""
    model_config = ConfigDict(extra="forbid")
    nombre: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    apellidos: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    correo: EmailStr = Field(max_length=150)
    contrasena: str = Field(min_length=8, max_length=128)
    edad: int = Field(ge=18, le=120, strict=True)
    nombre_tienda: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
    descripcion: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1000)]


class SolicitudVendedorOut(BaseModel):
    estado: Literal["PENDIENTE"] = "PENDIENTE"
    mensaje: str = "Tu solicitud fue enviada. Podrás ingresar cuando el administrador autorice tu cuenta."


class DecisionVendedorIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    estado: Literal["ACTIVO", "RECHAZADO"]


class EstadoIn(BaseModel):
    estado: str


class VendedorOut(BaseModel):
    id_vendedor: int
    id_usuario: int
    nombre_tienda: str
    descripcion: str | None = None
    correo: str
    estado: str
    nombre: str | None = None
    apellidos: str | None = None
    edad: int | None = None
    fecha_creacion: datetime | None = None


class NotificacionPatch(BaseModel):
    """Única modificación permitida sobre una notificación: marcarla como leída."""
    leida: Literal[True]
