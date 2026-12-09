from sqlalchemy import select, delete
from sqlalchemy.orm import Session

from app.models.carrito import CarritoItem
from app.models.producto import Producto, ACTIVO
from app.models.usuario import Usuario
from app.utils.excepciones import Conflicto, NoEncontrado


def _items(db: Session, u: Usuario):
    return db.scalars(select(CarritoItem).where(CarritoItem.id_usuario == u.id_usuario).order_by(CarritoItem.id_item)).all()


def _producto_comprable(p: Producto) -> bool:
    return p.estado == ACTIVO and p.vendedor.estado == "ACTIVO" and p.stock > 0


def obtener(db: Session, u: Usuario) -> dict:
    items, advertencias, total = [], [], 0
    for it in _items(db, u):
        p = it.producto
        ok = _producto_comprable(p) and it.cantidad <= p.stock
        if not ok:
            advertencias.append(f"'{p.nombre}' no tiene disponibilidad suficiente (solicitado {it.cantidad}, disponible {max(p.stock, 0)})")
        sub = p.precio * it.cantidad
        total += sub
        items.append({"id_producto": p.id_producto, "nombre": p.nombre, "precio_unitario": float(p.precio),
                      "cantidad": it.cantidad, "subtotal": float(sub), "stock": p.stock, "disponible": ok})
    return {"items": items, "total": float(total), "advertencias": advertencias}


def agregar(db: Session, u: Usuario, id_producto: int, cantidad: int):
    p = db.get(Producto, id_producto)
    if not p or not _producto_comprable(p):
        raise NoEncontrado("Producto no disponible")
    it = db.scalar(select(CarritoItem).where(CarritoItem.id_usuario == u.id_usuario, CarritoItem.id_producto == id_producto))
    nueva = cantidad + (it.cantidad if it else 0)
    if nueva > p.stock:
        raise Conflicto(f"Stock insuficiente: disponible {p.stock}")
    if it:
        it.cantidad = nueva
    else:
        db.add(CarritoItem(id_usuario=u.id_usuario, id_producto=id_producto, cantidad=cantidad))
    db.commit()
    return obtener(db, u)


def actualizar(db: Session, u: Usuario, id_producto: int, cantidad: int):
    it = db.scalar(select(CarritoItem).where(CarritoItem.id_usuario == u.id_usuario, CarritoItem.id_producto == id_producto))
    if not it:
        raise NoEncontrado("El producto no está en el carrito")
    if cantidad > it.producto.stock:
        raise Conflicto(f"Stock insuficiente: disponible {it.producto.stock}")
    it.cantidad = cantidad
    db.commit()
    return obtener(db, u)


def eliminar(db: Session, u: Usuario, id_producto: int):
    res = db.execute(delete(CarritoItem).where(CarritoItem.id_usuario == u.id_usuario, CarritoItem.id_producto == id_producto))
    if res.rowcount == 0:
        raise NoEncontrado("El producto no está en el carrito")
    db.commit()
    return obtener(db, u)


def vaciar(db: Session, u: Usuario):
    db.execute(delete(CarritoItem).where(CarritoItem.id_usuario == u.id_usuario))
    db.commit()


def validar_para_pago(db: Session, u: Usuario):
    items = _items(db, u)
    if not items:
        raise Conflicto("El carrito está vacío")
    ids = [i.id_producto for i in items]
    bloqueados = {p.id_producto: p for p in db.scalars(select(Producto).where(Producto.id_producto.in_(ids)).with_for_update()).unique()}
    problemas = []
    for it in items:
        p = bloqueados[it.id_producto]
        if not _producto_comprable(p):
            problemas.append(f"'{p.nombre}' ya no está disponible")
        elif it.cantidad > p.stock:
            problemas.append(f"'{p.nombre}': solicitado {it.cantidad}, disponible {p.stock}")
    if problemas:
        raise Conflicto("Disponibilidad insuficiente: " + "; ".join(problemas))
    return [(it, bloqueados[it.id_producto]) for it in items]
