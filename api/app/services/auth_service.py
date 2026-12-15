from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.categoria import Categoria
from app.models.rol import Rol, COMPRADOR, ADMINISTRADOR, VENDEDOR
from app.models.usuario import Usuario
from app.utils.excepciones import Conflicto, NoAutorizado, Prohibido, AppError
from app.utils.seguridad import hash_password, verificar_password, crear_token


def _rol(db: Session, nombre: str) -> Rol:
    r = db.scalar(select(Rol).where(Rol.nombre == nombre))
    if not r:
        r = Rol(nombre=nombre)
        db.add(r)
        db.flush()
    return r


def registrar_comprador(db: Session, data) -> Usuario:
    if db.scalar(select(Usuario).where(Usuario.correo == data.correo.lower())):
        raise Conflicto("El correo ya está registrado")
    u = Usuario(
        nombre=data.nombre, apellidos=data.apellidos, correo=data.correo.lower(),
        contrasena_hash=hash_password(data.contrasena), edad=data.edad, preferencias_interfaz={},
    )
    u.roles.append(_rol(db, COMPRADOR))
    if data.intereses:
        cats = db.scalars(select(Categoria).where(Categoria.id_categoria.in_(data.intereses), Categoria.estado == "ACTIVO")).all()
        if len(cats) != len(set(data.intereses)):
            raise AppError("Alguna categoría de interés no existe")
        u.intereses = list(cats)
    db.add(u)
    db.commit()
    return u


def login(db: Session, correo: str, contrasena: str, rol: str | None = None) -> str:
    u = db.scalar(select(Usuario).where(Usuario.correo == correo.lower()))
    if not u or not verificar_password(contrasena, u.contrasena_hash):
        raise NoAutorizado("Credenciales incorrectas")
    if rol == VENDEDOR and (VENDEDOR not in u.nombres_roles or not u.vendedor):
        raise Prohibido("Esta cuenta no pertenece al portal de vendedores. Usa el acceso principal.")
    estado_vendedor = u.vendedor.estado if u.vendedor else None
    if "RECHAZADO" in (u.estado, estado_vendedor):
        raise Prohibido("Tu solicitud de vendedor no fue autorizada.")
    if "PENDIENTE" in (u.estado, estado_vendedor):
        raise Prohibido("Tu solicitud está pendiente de autorización. Podrás ingresar cuando sea aprobada.")
    if u.estado != "ACTIVO":
        raise Prohibido("La cuenta no está activa")
    if rol == VENDEDOR and estado_vendedor != "ACTIVO":
        raise Prohibido("Tu cuenta de vendedor no está activa.")
    return crear_token(u)


def crear_admin_inicial(db: Session, correo: str, contrasena: str):
    if db.scalar(select(Usuario).where(Usuario.correo == correo.lower())):
        return
    u = Usuario(nombre="Administrador", correo=correo.lower(), contrasena_hash=hash_password(contrasena), preferencias_interfaz={})
    u.roles.append(_rol(db, ADMINISTRADOR))
    db.add(u)
    db.commit()
