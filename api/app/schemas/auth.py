from pydantic import BaseModel, EmailStr, Field
from typing import Literal


class RegistroIn(BaseModel):
    nombre: str = Field(min_length=1, max_length=100)
    apellidos: str | None = Field(default=None, max_length=100)
    correo: EmailStr
    contrasena: str = Field(min_length=8, max_length=128)
    edad: int = Field(ge=1, le=120)
    intereses: list[int] = Field(default_factory=list, max_length=6)


class LoginIn(BaseModel):
    correo: EmailStr
    contrasena: str
    rol: Literal["VENDEDOR"] | None = None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
