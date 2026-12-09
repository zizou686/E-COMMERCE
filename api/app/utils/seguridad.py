import hashlib
import hmac
import os
from datetime import timedelta

import jwt
from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.models.usuario import Usuario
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


def get_usuario_actual(token: str | None = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> Usuario:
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
    if usuario.estado != "ACTIVO":
        raise Prohibido("La cuenta no está activa")
    return usuario
