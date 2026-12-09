import logging
from decimal import Decimal

from sqlalchemy import select, or_
from sqlalchemy.orm import Session

from app.models.categoria import Categoria
from app.models.producto import (Producto, BORRADOR, PENDIENTE_REVISION, ACTIVO, AGOTADO, INACTIVO, RECHAZADO)
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.services import notificacion_service as notif
from app.utils.excepciones import AppError, Conflicto, NoEncontrado, Prohibido

log = logging.getLogger("trazabilidad.productos")
VISIBLES = (ACTIVO, AGOTADO)


def sincronizar_estado_stock(p: Producto):
    if p.estado == ACTIVO and p.stock <= 0:
        p.estado = AGOTADO
    elif p.estado == AGOTADO and p.stock > 0:
        p.estado = ACTIVO


def compatibilidad(p: Producto, usuario: Usuario | None) -> float:
    if usuario is None:
        return 0.0
    score = 0.0
    if usuario.edad is not None:
        if p.edad_minima is None and p.edad_maxima is None:
            score += 25
        elif (p.edad_minima is None or p.edad_minima <= usuario.edad) and (p.edad_maxima is None or usuario.edad <= p.edad_maxima):
            score += 50
    ids_interes = {c.id_categoria for c in usuario.intereses}
    nombres_interes = {c.nombre.lower() for c in usuario.intereses}
    coincidencias = len(ids_interes & {c.id_categoria for c in p.categorias})
    score += min(coincidencias * 20, 40)
    score += min(len(nombres_interes & {str(t).lower() for t in (p.etiquetas or [])}) * 5, 10)
    return float(score)


def serializar(p: Producto, usuario: Usuario | None = None, con_compat: bool = False) -> dict:
    return {
        "id_producto": p.id_producto, "id_vendedor": p.id_vendedor,
        "nombre_tienda": p.vendedor.nombre_tienda if p.vendedor else None,
        "nombre": p.nombre, "descripcion": p.descripcion, "precio": float(p.precio), "stock": p.stock,
        "stock_minimo": p.stock_minimo, "edad_minima": p.edad_minima, "edad_maxima": p.edad_maxima,
        "publico_objetivo": p.publico_objetivo, "categorias": list(p.categorias),
        "etiquetas": p.etiquetas or [], "imagenes": p.imagenes or [], "estado": p.estado,
        "disponible": p.estado == ACTIVO and p.stock > 0, "motivo_rechazo": p.motivo_rechazo,
        "compatibilidad": compatibilidad(p, usuario) if con_compat else None,
        "fecha_creacion": p.fecha_creacion,
    }


def _categorias(db: Session, ids: list[int]) -> list[Categoria]:
    ids_set = set(ids)
    if not ids_set:
        return []
    cats = db.scalars(select(Categoria).where(Categoria.id_categoria.in_(ids_set), Categoria.estado == "ACTIVO")).all()
    if len(cats) != len(ids_set):
        raise AppError("Alguna categoría no existe o no está activa")
    return list(cats)


def obtener(db: Session, id_producto: int) -> Producto:
    p = db.get(Producto, id_producto)
    if not p:
        raise NoEncontrado("Producto no encontrado")
    return p


def obtener_visible(db: Session, id_producto: int, usuario: Usuario) -> Producto:
    p = obtener(db, id_producto)
    es_admin = "ADMINISTRADOR" in usuario.nombres_roles
    es_dueno = usuario.vendedor is not None and usuario.vendedor.id_vendedor == p.id_vendedor
    if p.estado in VISIBLES and p.vendedor.estado == "ACTIVO":
        return p
    if es_admin or es_dueno:
        return p
    raise NoEncontrado("Producto no encontrado")


def obtener_propio(db: Session, vendedor: Vendedor, id_producto: int) -> Producto:
    p = obtener(db, id_producto)
    if p.id_vendedor != vendedor.id_vendedor:
        raise Prohibido("El producto pertenece a otro vendedor")
    return p


def crear(db: Session, vendedor: Vendedor, data) -> Producto:
    p = Producto(
        id_vendedor=vendedor.id_vendedor, nombre=data.nombre, descripcion=data.descripcion, precio=data.precio,
        stock=data.stock, stock_minimo=data.stock_minimo, edad_minima=data.edad_minima, edad_maxima=data.edad_maxima,
        publico_objetivo=data.publico_objetivo, etiquetas=data.etiquetas, imagenes=data.imagenes, estado=BORRADOR,
    )
    p.categorias = _categorias(db, data.categorias)
    db.add(p)
    db.commit()
    log.info("producto creado id=%s vendedor=%s", p.id_producto, vendedor.id_vendedor)
    return p


def actualizar(db: Session, vendedor: Vendedor, id_producto: int, data) -> Producto:
    p = obtener_propio(db, vendedor, id_producto)
    if p.estado == PENDIENTE_REVISION:
        raise Conflicto("El producto está en revisión y no puede editarse")
    campos = data.model_dump(exclude_unset=True)
    cats = campos.pop("categorias", None)
    for k, v in campos.items():
        setattr(p, k, v)
    emin, emax = p.edad_minima, p.edad_maxima
    if emin is not None and emax is not None and emin > emax:
        raise AppError("edad_minima no puede ser mayor que edad_maxima")
    if cats is not None:
        p.categorias = _categorias(db, cats)
    if p.estado == RECHAZADO:
        p.estado = BORRADOR
    sincronizar_estado_stock(p)
    db.commit()
    log.info("producto actualizado id=%s", p.id_producto)
    return p


def enviar_revision(db: Session, vendedor: Vendedor, id_producto: int) -> Producto:
    p = obtener_propio(db, vendedor, id_producto)
    if p.estado not in (BORRADOR, RECHAZADO):
        raise Conflicto("Solo productos en borrador o rechazados pueden enviarse a revisión")
    if not p.categorias:
        raise AppError("El producto debe tener al menos una categoría")
    p.estado = PENDIENTE_REVISION
    p.motivo_rechazo = None
    notif.notificar_admins(db, "PRODUCTO_PENDIENTE_REVISION", f"Producto #{p.id_producto} '{p.nombre}' pendiente de revisión")
    db.commit()
    return p


def desactivar(db: Session, vendedor: Vendedor, id_producto: int) -> Producto:
    p = obtener_propio(db, vendedor, id_producto)
    if p.estado not in (ACTIVO, AGOTADO):
        raise Conflicto("Solo productos activos o agotados pueden desactivarse")
    p.estado = INACTIVO
    db.commit()
    log.info("producto desactivado id=%s", p.id_producto)
    return p


def reactivar(db: Session, vendedor: Vendedor, id_producto: int) -> Producto:
    p = obtener_propio(db, vendedor, id_producto)
    if p.estado != INACTIVO:
        raise Conflicto("Solo productos inactivos pueden reactivarse")
    p.estado = ACTIVO
    sincronizar_estado_stock(p)
    db.commit()
    return p


def ajustar_stock(db: Session, vendedor: Vendedor, id_producto: int, stock: int, stock_minimo: int | None) -> Producto:
    p = obtener_propio(db, vendedor, id_producto)
    anterior = p.stock
    p.stock = stock
    if stock_minimo is not None:
        p.stock_minimo = stock_minimo
    sincronizar_estado_stock(p)
    _alerta_stock(db, p)
    db.commit()
    log.info("stock producto=%s %s->%s vendedor=%s", p.id_producto, anterior, stock, vendedor.id_vendedor)
    return p


def _alerta_stock(db: Session, p: Producto):
    if p.estado in (ACTIVO, AGOTADO) and p.stock <= p.stock_minimo:
        notif.notificar(db, p.vendedor.id_usuario, "ALERTA_INVENTARIO",
                        f"Stock bajo en '{p.nombre}': {p.stock} (mínimo {p.stock_minimo})")


def descontar_stock(db: Session, p: Producto, cantidad: int):
    p.stock -= cantidad
    sincronizar_estado_stock(p)
    _alerta_stock(db, p)


def restaurar_stock(db: Session, p: Producto, cantidad: int):
    p.stock += cantidad
    sincronizar_estado_stock(p)


def alertas_inventario(db: Session, vendedor: Vendedor):
    return db.scalars(select(Producto).where(Producto.id_vendedor == vendedor.id_vendedor,
                                             Producto.estado.in_((ACTIVO, AGOTADO)),
                                             Producto.stock <= Producto.stock_minimo)).all()


def listar_propios(db: Session, vendedor: Vendedor, estado: str | None = None):
    stmt = select(Producto).where(Producto.id_vendedor == vendedor.id_vendedor)
    if estado:
        stmt = stmt.where(Producto.estado == estado)
    return db.scalars(stmt.order_by(Producto.id_producto.desc())).all()


def _catalogo_base(db, q, id_categoria, precio_min, precio_max, solo_disponibles, edad,
                   id_vendedor=None, estado=None, stock_bajo=False, ver_todo=False):
    """ver_todo=True (admin / vendedor propietario) quita el filtro de visibilidad pública."""
    if ver_todo:
        stmt = select(Producto)
    else:
        stmt = (select(Producto).join(Vendedor, Vendedor.id_vendedor == Producto.id_vendedor)
                .where(Producto.estado.in_(VISIBLES), Vendedor.estado == "ACTIVO"))
    if id_vendedor is not None:
        stmt = stmt.where(Producto.id_vendedor == id_vendedor)
    if estado:
        stmt = stmt.where(Producto.estado == estado)
    if stock_bajo:
        stmt = stmt.where(Producto.estado.in_(VISIBLES), Producto.stock <= Producto.stock_minimo)
    if q:
        like = f"%{q}%"
        stmt = stmt.where(or_(Producto.nombre.ilike(like), Producto.descripcion.ilike(like)))
    if id_categoria:
        stmt = stmt.where(Producto.categorias.any(Categoria.id_categoria == id_categoria))
    if precio_min is not None:
        stmt = stmt.where(Producto.precio >= Decimal(str(precio_min)))
    if precio_max is not None:
        stmt = stmt.where(Producto.precio <= Decimal(str(precio_max)))
    if solo_disponibles:
        stmt = stmt.where(Producto.estado == ACTIVO, Producto.stock > 0)
    if edad is not None:
        stmt = stmt.where(or_(Producto.edad_minima.is_(None), Producto.edad_minima <= edad),
                          or_(Producto.edad_maxima.is_(None), Producto.edad_maxima >= edad))
    return db.scalars(stmt).unique().all()


def listar_catalogo(db: Session, usuario: Usuario, q=None, id_categoria=None, precio_min=None, precio_max=None,
                    solo_disponibles=False, edad=None, limit=50, offset=0, id_vendedor=None, estado=None,
                    stock_bajo=False, ver_todo=False):
    productos = _catalogo_base(db, q, id_categoria, precio_min, precio_max, solo_disponibles, edad,
                               id_vendedor, estado, stock_bajo, ver_todo)
    ordenados = sorted(productos, key=lambda p: (-compatibilidad(p, usuario), -p.id_producto))
    return [serializar(p, usuario, True) for p in ordenados[offset:offset + limit]]


def recomendados(db: Session, usuario: Usuario, limit=20):
    productos = _catalogo_base(db, None, None, None, None, True, None)
    ordenados = sorted(productos, key=lambda p: (-compatibilidad(p, usuario), -p.id_producto))
    return [serializar(p, usuario, True) for p in ordenados[:limit]]


def listar_categorias(db: Session, solo_activas=True):
    stmt = select(Categoria)
    if solo_activas:
        stmt = stmt.where(Categoria.estado == "ACTIVO")
    return db.scalars(stmt.order_by(Categoria.nombre)).all()


def obtener_categoria(db: Session, id_categoria: int) -> Categoria:
    c = db.get(Categoria, id_categoria)
    if not c:
        raise NoEncontrado("Categoría no encontrada")
    return c


def crear_categoria(db: Session, data) -> Categoria:
    if db.scalar(select(Categoria).where(Categoria.nombre == data.nombre)):
        raise Conflicto("La categoría ya existe")
    c = Categoria(nombre=data.nombre, descripcion=data.descripcion)
    db.add(c)
    db.commit()
    return c


def listar_para_admin(db: Session, estado: str | None = None):
    stmt = select(Producto)
    if estado:
        stmt = stmt.where(Producto.estado == estado)
    return db.scalars(stmt.order_by(Producto.id_producto.desc())).all()


def revisar(db: Session, admin: Usuario, id_producto: int, aprobar: bool, motivo: str | None) -> Producto:
    p = obtener(db, id_producto)
    if p.estado != PENDIENTE_REVISION:
        raise Conflicto("El producto no está pendiente de revisión")
    if aprobar:
        p.estado = ACTIVO
        p.motivo_rechazo = None
        sincronizar_estado_stock(p)
        msg = f"Su producto '{p.nombre}' fue aprobado"
    else:
        if not motivo:
            raise AppError("Debe indicar el motivo del rechazo")
        p.estado = RECHAZADO
        p.motivo_rechazo = motivo
        msg = f"Su producto '{p.nombre}' fue rechazado: {motivo}"
    notif.notificar(db, p.vendedor.id_usuario, "REVISION_PRODUCTO", msg)
    db.commit()
    log.info("producto %s %s por admin=%s", p.id_producto, p.estado, admin.id_usuario)
    return p


def cambiar_estado_admin(db: Session, admin: Usuario, id_producto: int, estado: str) -> Producto:
    p = obtener(db, id_producto)
    if estado not in (ACTIVO, INACTIVO):
        raise AppError("El administrador solo puede establecer ACTIVO o INACTIVO")
    if estado == ACTIVO and p.estado not in (INACTIVO, AGOTADO):
        raise Conflicto("Solo productos inactivos pueden reactivarse")
    p.estado = estado
    sincronizar_estado_stock(p)
    db.commit()
    log.info("producto %s -> %s por admin=%s", p.id_producto, p.estado, admin.id_usuario)
    return p
