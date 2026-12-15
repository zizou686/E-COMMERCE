from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.categoria import Categoria
from app.models.direccion import Direccion
from app.models.rol import Rol, VENDEDOR
from app.models.usuario import Usuario
from app.models.vendedor import ESTADOS_SOLICITUD, Vendedor
from app.services import notificacion_service
from app.services.auth_service import _rol
from app.utils.excepciones import AppError, Conflicto, NoEncontrado
from app.utils.seguridad import hash_password

ESTADOS_USUARIO = {"ACTIVO", "INACTIVO", "SUSPENDIDO"}
ESTADOS_VENDEDOR = {"ACTIVO", "INACTIVO", "SUSPENDIDO"}


def perfil_adaptacion(edad: int | None) -> dict:
    if edad is None or 18 <= edad < 60:
        return {"perfil": "ESTANDAR", "tamano_texto": "medio", "tamano_botones": "medio", "densidad": "media",
                "contraste": "normal", "productos_por_pagina": 24, "info_tarjeta": "completa", "guia_compra": "minima"}
    if edad < 12:
        return {"perfil": "INFANTIL", "tamano_texto": "grande", "tamano_botones": "grande", "densidad": "baja",
                "contraste": "alto", "productos_por_pagina": 6, "info_tarjeta": "basica", "guia_compra": "alta"}
    if edad < 18:
        return {"perfil": "JUVENIL", "tamano_texto": "medio", "tamano_botones": "medio", "densidad": "media",
                "contraste": "normal", "productos_por_pagina": 18, "info_tarjeta": "completa", "guia_compra": "media"}
    return {"perfil": "ACCESIBLE", "tamano_texto": "grande", "tamano_botones": "grande", "densidad": "baja",
            "contraste": "alto", "productos_por_pagina": 8, "info_tarjeta": "basica", "guia_compra": "alta"}


def serializar(u: Usuario) -> dict:
    perfil = perfil_adaptacion(u.edad)
    perfil.update(u.preferencias_interfaz or {})
    return {
        "id_usuario": u.id_usuario, "nombre": u.nombre, "apellidos": u.apellidos, "correo": u.correo,
        "edad": u.edad, "estado": u.estado, "roles": u.nombres_roles,
        "perfil_adaptacion": perfil, "preferencias_interfaz": u.preferencias_interfaz or {},
        "intereses": list(u.intereses),
        "vendedor": ({"id_vendedor": u.vendedor.id_vendedor, "nombre_tienda": u.vendedor.nombre_tienda,
                      "estado": u.vendedor.estado} if u.vendedor else None),
    }


def actualizar_perfil(db: Session, u: Usuario, data) -> Usuario:
    if data.nombre is not None:
        u.nombre = data.nombre
    if data.apellidos is not None:
        u.apellidos = data.apellidos
    if data.edad is not None:
        u.edad = data.edad
    if data.contrasena:
        u.contrasena_hash = hash_password(data.contrasena)
    db.commit()
    return u


def establecer_intereses(db: Session, u: Usuario, ids: list[int]) -> Usuario:
    ids = set(ids)
    cats = db.scalars(select(Categoria).where(Categoria.id_categoria.in_(ids), Categoria.estado == "ACTIVO")).all() if ids else []
    if len(cats) != len(ids):
        raise AppError("Alguna categoría no existe o no está activa")
    u.intereses = list(cats)
    db.commit()
    return u


def establecer_preferencias(db: Session, u: Usuario, prefs: dict) -> Usuario:
    u.preferencias_interfaz = {**(u.preferencias_interfaz or {}), **prefs}
    db.commit()
    return u


def listar_direcciones(db: Session, u: Usuario):
    return db.scalars(select(Direccion).where(Direccion.id_usuario == u.id_usuario, Direccion.estado_direccion == "ACTIVA")
                      .order_by(Direccion.id_direccion)).all()


def _quitar_principal(db: Session, u: Usuario, excepto: int | None = None):
    for d in db.scalars(select(Direccion).where(Direccion.id_usuario == u.id_usuario, Direccion.es_principal.is_(True))):
        if d.id_direccion != excepto:
            d.es_principal = False


def crear_direccion(db: Session, u: Usuario, data) -> Direccion:
    tiene = db.scalar(select(Direccion.id_direccion).where(Direccion.id_usuario == u.id_usuario, Direccion.estado_direccion == "ACTIVA"))
    d = Direccion(id_usuario=u.id_usuario, **data.model_dump())
    if not tiene:
        d.es_principal = True
    db.add(d)
    db.flush()
    if d.es_principal:
        _quitar_principal(db, u, d.id_direccion)
    db.commit()
    return d


def _obtener_direccion(db: Session, u: Usuario, id_direccion: int) -> Direccion:
    d = db.get(Direccion, id_direccion)
    if not d or d.id_usuario != u.id_usuario or d.estado_direccion != "ACTIVA":
        raise NoEncontrado("Dirección no encontrada")
    return d


def obtener_direccion(db: Session, u: Usuario, id_direccion: int) -> Direccion:
    return _obtener_direccion(db, u, id_direccion)


def actualizar_direccion(db: Session, u: Usuario, id_direccion: int, data) -> Direccion:
    d = _obtener_direccion(db, u, id_direccion)
    for k, v in data.model_dump().items():
        setattr(d, k, v)
    if d.es_principal:
        _quitar_principal(db, u, d.id_direccion)
    db.commit()
    return d


def eliminar_direccion(db: Session, u: Usuario, id_direccion: int):
    d = _obtener_direccion(db, u, id_direccion)
    d.estado_direccion = "INACTIVA"
    d.es_principal = False
    db.commit()


def crear_vendedor(db: Session, data) -> Usuario:
    if db.scalar(select(Usuario).where(Usuario.correo == data.correo.lower())):
        raise Conflicto("El correo ya está registrado")
    u = Usuario(nombre=data.nombre, apellidos=data.apellidos, correo=data.correo.lower(),
                contrasena_hash=hash_password(data.contrasena), edad=data.edad, preferencias_interfaz={})
    u.roles.append(_rol(db, VENDEDOR))
    u.vendedor = Vendedor(nombre_tienda=data.nombre_tienda, descripcion=data.descripcion)
    db.add(u)
    db.commit()
    return u


def solicitar_vendedor(db: Session, data) -> Usuario:
    correo = data.correo.lower()
    if db.scalar(select(Usuario).where(Usuario.correo == correo)):
        raise Conflicto("El correo ya está registrado")
    u = Usuario(nombre=data.nombre, apellidos=data.apellidos, correo=correo,
                contrasena_hash=hash_password(data.contrasena), edad=data.edad,
                preferencias_interfaz={}, estado="PENDIENTE")
    u.roles.append(_rol(db, VENDEDOR))
    u.vendedor = Vendedor(nombre_tienda=data.nombre_tienda, descripcion=data.descripcion, estado="PENDIENTE")
    db.add(u)
    try:
        db.flush()
        notificacion_service.notificar_admins(db, "SOLICITUD_VENDEDOR", f"Nueva solicitud de vendedor: {u.vendedor.nombre_tienda}.")
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if db.scalar(select(Usuario).where(Usuario.correo == correo)):
            raise Conflicto("El correo ya está registrado") from exc
        raise
    return u


def resolver_solicitud_vendedor(db: Session, id_vendedor: int, estado: str) -> Vendedor:
    if estado not in {"ACTIVO", "RECHAZADO"}:
        raise AppError("Elige autorizar o rechazar la solicitud")
    # Bloqueo de fila en PostgreSQL: dos administradores no pueden decidir a la vez.
    v = db.scalar(select(Vendedor).where(Vendedor.id_vendedor == id_vendedor)
                  .with_for_update().execution_options(populate_existing=True))
    if not v:
        raise NoEncontrado("Vendedor no encontrado")
    if v.estado != "PENDIENTE" or v.usuario.estado != "PENDIENTE":
        raise Conflicto("Esta solicitud ya fue atendida")
    v.estado = estado
    v.usuario.estado = estado
    if estado == "ACTIVO":
        notificacion_service.notificar(db, v.id_usuario, "VENDEDOR_AUTORIZADO",
                                       "¡Tu tienda fue autorizada! Ya puedes comenzar a vender.")
    db.commit()
    return v


def listar_usuarios(db: Session, rol: str | None = None, estado: str | None = None, limit: int = 100, offset: int = 0):
    stmt = select(Usuario)
    if rol:
        stmt = stmt.join(Usuario.roles).where(Rol.nombre == rol)
    if estado:
        stmt = stmt.where(Usuario.estado == estado)
    return db.scalars(stmt.order_by(Usuario.id_usuario).limit(limit).offset(offset)).unique().all()


def cambiar_estado_usuario(db: Session, id_usuario: int, estado: str, actor: Usuario) -> Usuario:
    if estado not in ESTADOS_USUARIO:
        raise AppError(f"Estado inválido. Valores: {sorted(ESTADOS_USUARIO)}")
    u = db.get(Usuario, id_usuario)
    if not u:
        raise NoEncontrado("Usuario no encontrado")
    if u.id_usuario == actor.id_usuario and estado != "ACTIVO":
        raise AppError("No puede desactivar su propia cuenta")
    if u.estado in ESTADOS_SOLICITUD or (u.vendedor and u.vendedor.estado in ESTADOS_SOLICITUD):
        raise Conflicto("Gestiona esta solicitud desde Vendedores")
    u.estado = estado
    db.commit()
    return u


def listar_vendedores(db: Session, estado: str | None = None, limit: int = 100, offset: int = 0):
    stmt = select(Vendedor)
    if estado:
        stmt = stmt.where(Vendedor.estado == estado)
    return db.scalars(stmt.order_by(Vendedor.id_vendedor).limit(limit).offset(offset)).all()


def obtener_usuario(db: Session, id_usuario: int) -> Usuario:
    u = db.get(Usuario, id_usuario)
    if not u:
        raise NoEncontrado("Usuario no encontrado")
    return u


def obtener_vendedor(db: Session, id_vendedor: int) -> Vendedor:
    v = db.get(Vendedor, id_vendedor)
    if not v:
        raise NoEncontrado("Vendedor no encontrado")
    return v


def serializar_vendedor(v: Vendedor) -> dict:
    return {"id_vendedor": v.id_vendedor, "id_usuario": v.id_usuario, "nombre_tienda": v.nombre_tienda,
            "descripcion": v.descripcion, "correo": v.usuario.correo, "estado": v.estado,
            "nombre": v.usuario.nombre, "apellidos": v.usuario.apellidos, "edad": v.usuario.edad,
            "fecha_creacion": v.usuario.fecha_creacion}


def cambiar_estado_vendedor(db: Session, id_vendedor: int, estado: str) -> Vendedor:
    if estado not in ESTADOS_VENDEDOR:
        raise AppError(f"Estado inválido. Valores: {sorted(ESTADOS_VENDEDOR)}")
    v = db.get(Vendedor, id_vendedor)
    if not v:
        raise NoEncontrado("Vendedor no encontrado")
    if v.estado in ESTADOS_SOLICITUD or v.usuario.estado in ESTADOS_SOLICITUD:
        raise Conflicto("Gestiona esta solicitud desde Vendedores")
    v.estado = estado
    db.commit()
    return v
