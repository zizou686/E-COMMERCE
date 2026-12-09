from fastapi import Depends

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


def es_admin(usuario: Usuario) -> bool:
    return ADMINISTRADOR in usuario.nombres_roles


def vendedor_de(usuario: Usuario) -> Vendedor:
    """Devuelve el vendedor ACTIVO del usuario o lanza 403. Útil cuando el rol se evalúa dentro del endpoint."""
    if VENDEDOR not in usuario.nombres_roles:
        raise Prohibido("No tiene permisos para esta operación")
    v = usuario.vendedor
    if not v or v.estado != "ACTIVO":
        raise Prohibido("La cuenta de vendedor no está activa")
    return v


def vendedor_actual(usuario: Usuario = Depends(vendedor_usuario_actual)) -> Vendedor:
    return vendedor_de(usuario)
