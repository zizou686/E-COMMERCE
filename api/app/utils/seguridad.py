import hashlib
import hmac
import os
from datetime import timedelta

import jwt
from fastapi import Depends, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.models.usuario import Usuario
from app.models.vendedor import ESTADOS_SOLICITUD
from app.utils.excepciones import NoAutorizado, Prohibido

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/sesiones/oauth2", auto_error=False)
_ITER = 260_000


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, _ITER)
    return f"{salt.hex()}${dk.hex()}"


def verificar_password(password: str, almacenado: str) -> bool:
    try:
        salt_hex, dk_hex = almacenado.split("$")
        dk = hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt_hex), _ITER)
        return hmac.compare_digest(dk.hex(), dk_hex)
    except Exception:
        return False


def crear_token(usuario: Usuario) -> str:
    payload = {
        "sub": str(usuario.id_usuario),
        "roles": usuario.nombres_roles,
        "exp": config.ahora() + timedelta(minutes=config.TOKEN_MINUTOS),
    }
    return jwt.encode(payload, config.SECRET_KEY, algorithm=config.ALGORITHM)


METODOS_SEGUROS = {"GET", "HEAD", "OPTIONS"}
CABECERA_CSRF = "X-Requested-With"


def _token_de_la_peticion(request: Request, token_bearer: str | None) -> str | None:
    """Prioridad: cabecera Authorization: Bearer (Swagger, pruebas, otros clientes) y, si no viene,
    la cookie HttpOnly que usa la interfaz web.

    Protección CSRF para la cookie: un sitio ajeno no puede añadir cabeceras personalizadas a una petición
    hacia este API sin pasar el preflight de CORS (que solo admite los orígenes configurados). Por eso,
    en métodos que modifican datos autenticados por cookie se exige la cabecera X-Requested-With.
    La cookie además es SameSite=Strict (segunda capa)."""
    if token_bearer:
        return token_bearer
    token_cookie = request.cookies.get(config.COOKIE_NOMBRE)
    if token_cookie and request.method not in METODOS_SEGUROS and not request.headers.get(CABECERA_CSRF):
        raise Prohibido("Falta la cabecera de protección CSRF")
    return token_cookie


def get_usuario_actual(request: Request, token_bearer: str | None = Depends(oauth2_scheme),
                       db: Session = Depends(get_db)) -> Usuario:
    token = _token_de_la_peticion(request, token_bearer)
    if not token:
        raise NoAutorizado("Autenticación requerida")
    try:
        data = jwt.decode(token, config.SECRET_KEY, algorithms=[config.ALGORITHM])
        id_usuario = int(data["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise NoAutorizado("Token inválido o expirado")
    usuario = db.get(Usuario, id_usuario)
    if not usuario:
        raise NoAutorizado("Usuario no encontrado")
    if usuario.vendedor and usuario.vendedor.estado in ESTADOS_SOLICITUD:
        raise Prohibido("Tu solicitud de vendedor no está autorizada")
    if usuario.estado != "ACTIVO":
        raise Prohibido("La cuenta no está activa")
    return usuario
