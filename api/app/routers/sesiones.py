"""Sesiones de autenticación. El token es el recurso que se crea (POST /sesiones)."""
from fastapi import APIRouter, Depends, Response
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import LoginIn, TokenOut
from app.services import auth_service

router = APIRouter(prefix="/sesiones", tags=["sesiones"])


@router.post("", response_model=TokenOut, status_code=201, summary="Iniciar sesión (crea un token)")
def crear_sesion(data: LoginIn, response: Response, db: Session = Depends(get_db)):
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=auth_service.login(db, data.correo, data.contrasena))


@router.post("/oauth2", response_model=TokenOut, status_code=201, include_in_schema=False)
def crear_sesion_oauth2(response: Response, form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    """Variante application/x-www-form-urlencoded que usa el botón 'Authorize' de Swagger UI."""
    response.headers["Cache-Control"] = "no-store"
    return TokenOut(access_token=auth_service.login(db, form.username, form.password))
