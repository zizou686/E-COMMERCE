"""Sesiones de autenticación. El token es el recurso que se crea (POST /sesiones) y se destruye (DELETE /sesiones/actual).

Además de devolver el token en el cuerpo (para Swagger y clientes no-navegador), se guarda en una cookie
HttpOnly + SameSite=Strict: la interfaz web nunca maneja el token desde JavaScript."""
from fastapi import APIRouter, Depends, Request, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app import config
from app.database import get_db
from app.schemas.auth import LoginIn, TokenOut
from app.services import auth_service
from app.utils import limite_login
from app.utils.excepciones import NoAutorizado

router = APIRouter(prefix="/sesiones", tags=["sesiones"])


def _ip(request: Request) -> str:
    return request.client.host if request.client else "desconocida"


def _login(request: Request, response: Response, db: Session, correo: str, contrasena: str, rol: str | None = None) -> TokenOut:
    ip = _ip(request)
    limite_login.verificar(ip, correo)
    try:
        token = auth_service.login(db, correo, contrasena, rol)
    except NoAutorizado:
        limite_login.registrar_fallo(ip, correo)
        raise
    limite_login.limpiar(ip, correo)
    response.headers["Cache-Control"] = "no-store"
    response.set_cookie(
        key=config.COOKIE_NOMBRE, value=token, max_age=config.TOKEN_MINUTOS * 60, path="/api",
        httponly=True, secure=config.COOKIE_SEGURA, samesite="strict",
    )
    return TokenOut(access_token=token)


@router.post("", response_model=TokenOut, status_code=201, summary="Iniciar sesión (crea un token)")
def crear_sesion(data: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    return _login(request, response, db, data.correo, data.contrasena, data.rol)


@router.post("/oauth2", response_model=TokenOut, status_code=201, include_in_schema=False)
def crear_sesion_oauth2(request: Request, response: Response, form: OAuth2PasswordRequestForm = Depends(),
                        db: Session = Depends(get_db)):
    """Variante application/x-www-form-urlencoded que usa el botón 'Authorize' de Swagger UI."""
    return _login(request, response, db, form.username, form.password)


@router.delete("/actual", status_code=204, summary="Cerrar sesión (borra la cookie de sesión)")
def cerrar_sesion(response: Response):
    response.delete_cookie(key=config.COOKIE_NOMBRE, path="/api", httponly=True,
                           secure=config.COOKIE_SEGURA, samesite="strict")
