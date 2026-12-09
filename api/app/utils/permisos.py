from fastapi import Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.rol import COMPRADOR, VENDEDOR, ADMINISTRADOR
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.utils.excepciones import Prohibido
from app.utils.seguridad import get_usuario_actual


def requiere_roles(*roles: str):
    def dep(usuario: Usuario = Depends(get_usuario_actual)) -> Usuario:
        if not set(roles) & set(usuario.nombres_roles):
            raise Prohibido("No tiene permisos para esta operación")
        return usuario
    return dep


comprador_actual = requiere_roles(COMPRADOR)
admin_actual = requiere_roles(ADMINISTRADOR)
vendedor_usuario_actual = requiere_roles(VENDEDOR)


def vendedor_actual(usuario: Usuario = Depends(vendedor_usuario_actual), db: Session = Depends(get_db)) -> Vendedor:
    v = usuario.vendedor
    if not v or v.estado != "ACTIVO":
        raise Prohibido("La cuenta de vendedor no está activa")
    return v
