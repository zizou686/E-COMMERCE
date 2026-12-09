from fastapi import APIRouter, Depends
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.auth import LoginIn, RegistroIn, TokenOut
from app.schemas.usuario import UsuarioOut
from app.services import auth_service, usuario_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/registro", response_model=UsuarioOut, status_code=201)
def registro(data: RegistroIn, db: Session = Depends(get_db)):
    return usuario_service.serializar(auth_service.registrar_comprador(db, data))


@router.post("/login", response_model=TokenOut)
def login(data: LoginIn, db: Session = Depends(get_db)):
    return TokenOut(access_token=auth_service.login(db, data.correo, data.contrasena))


@router.post("/token", response_model=TokenOut, include_in_schema=False)
def token(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    return TokenOut(access_token=auth_service.login(db, form.username, form.password))
