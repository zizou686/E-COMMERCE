from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import ahora
from app.models.notificacion import Notificacion
from app.models.rol import Rol, ADMINISTRADOR
from app.models.usuario import Usuario
from app.utils.excepciones import NoEncontrado


def notificar(db: Session, id_usuario: int, tipo: str, mensaje: str, id_compra=None, id_pedido=None) -> Notificacion:
    n = Notificacion(id_usuario=id_usuario, tipo=tipo, mensaje=mensaje[:500], id_compra=id_compra, id_pedido=id_pedido)
    db.add(n)
    return n


def notificar_admins(db: Session, tipo: str, mensaje: str, id_pedido=None):
    admins = db.scalars(
        select(Usuario).join(Usuario.roles).where(Rol.nombre == ADMINISTRADOR, Usuario.estado == "ACTIVO")
    ).unique().all()
    for a in admins:
        notificar(db, a.id_usuario, tipo, mensaje, id_pedido=id_pedido)


def listar(db: Session, usuario: Usuario, leida: bool | None = None, limit: int = 100, offset: int = 0):
    stmt = select(Notificacion).where(Notificacion.id_usuario == usuario.id_usuario)
    if leida is not None:
        stmt = stmt.where(Notificacion.leida.is_(leida))
    return db.scalars(stmt.order_by(Notificacion.fecha_creacion.desc(), Notificacion.id_notificacion.desc())
                      .limit(limit).offset(offset)).all()


def marcar_leida(db: Session, usuario: Usuario, id_notificacion: int) -> Notificacion:
    n = db.get(Notificacion, id_notificacion)
    if not n or n.id_usuario != usuario.id_usuario:
        raise NoEncontrado("Notificación no encontrada")
    if not n.leida:
        n.leida = True
        n.fecha_lectura = ahora()
    db.commit()
    return n
