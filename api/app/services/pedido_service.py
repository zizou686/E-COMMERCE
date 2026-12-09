import logging
from collections import defaultdict
from datetime import timedelta

from sqlalchemy import select, func
from sqlalchemy.orm import Session

from app import config
from app.config import ahora
from app.models.carrito import CarritoItem
from app.models.compra import Compra
from app.models.detalle_pedido import DetallePedido
from app.models.direccion import Direccion
from app.models.historial_estado_pedido import HistorialEstadoPedido
from app.models.incidencia_pedido import IncidenciaPedido, INCUMPLIMIENTO_ENVIO, ABIERTA, RESUELTA
from app.models.notificacion import Notificacion
from app.models.pedido import (Pedido, TRANSICIONES, PENDIENTE_ENTREGA, EN_PREPARACION, LISTO_PARA_ENVIO,
                               ENVIADO, ENTREGADO, CANCELADO, ESTADOS_PREVIOS_ENVIO)
from app.models.producto import Producto
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.services import carrito_service, pago_service, producto_service
from app.services import notificacion_service as notif
from app.utils.excepciones import AppError, Conflicto, NoEncontrado, Prohibido

log = logging.getLogger("trazabilidad.pedidos")


# ---------- serialización ----------
def _incumplimiento(p: Pedido) -> bool:
    return any(i.tipo == INCUMPLIMIENTO_ENVIO and i.estado == ABIERTA for i in p.incidencias)


def resumen(p: Pedido) -> dict:
    c = p.compra
    return {"id_pedido": p.id_pedido, "id_compra": p.id_compra, "id_vendedor": p.id_vendedor,
            "cliente": f"{c.usuario.nombre} {c.usuario.apellidos or ''}".strip(), "fecha": p.fecha_creacion,
            "total": float(p.total), "estado": p.estado, "incumplimiento_envio": _incumplimiento(p)}


def serializar(p: Pedido) -> dict:
    c = p.compra
    d = resumen(p)
    d.update({
        "id_usuario_comprador": c.id_usuario, "tienda": p.vendedor.nombre_tienda, "fecha_pago": p.fecha_pago,
        "fecha_limite_envio": p.fecha_limite_envio, "fecha_actualizacion": p.fecha_actualizacion,
        "direccion_entrega": {"calle": c.calle_entrega, "numero_exterior": c.numero_exterior_entrega,
                              "colonia": c.colonia_entrega, "municipio": c.municipio_entrega,
                              "estado": c.estado_entrega, "codigo_postal": c.codigo_postal_entrega},
        "codigo_postal_destino": c.codigo_postal_entrega,
        "detalles": [{"id_producto": x.id_producto, "nombre_producto_compra": x.nombre_producto_compra,
                      "cantidad": x.cantidad, "precio_unitario": float(x.precio_unitario),
                      "subtotal": float(x.cantidad * x.precio_unitario)} for x in p.detalles],
        "envio": p.envio,
    })
    return d


# ---------- acceso ----------
def obtener_autorizado(db: Session, id_pedido: int, usuario: Usuario) -> Pedido:
    p = db.get(Pedido, id_pedido)
    if not p:
        raise NoEncontrado("Pedido no encontrado")
    roles = usuario.nombres_roles
    if "ADMINISTRADOR" in roles:
        return p
    if usuario.vendedor and usuario.vendedor.id_vendedor == p.id_vendedor and "VENDEDOR" in roles:
        return p
    if p.compra.id_usuario == usuario.id_usuario:
        return p
    raise NoEncontrado("Pedido no encontrado")


def obtener_de_vendedor(db: Session, vendedor: Vendedor, id_pedido: int) -> Pedido:
    p = db.get(Pedido, id_pedido)
    if not p:
        raise NoEncontrado("Pedido no encontrado")
    if p.id_vendedor != vendedor.id_vendedor:
        raise Prohibido("El pedido pertenece a otro vendedor")
    return p


def listar_visibles(db: Session, usuario: Usuario, estado: str | None = None, id_vendedor: int | None = None,
                    id_compra: int | None = None, limit: int = 50, offset: int = 0):
    """Colección única de pedidos: el alcance depende del rol y los filtros solo estrechan el resultado."""
    stmt = select(Pedido)
    roles = usuario.nombres_roles
    if "ADMINISTRADOR" in roles:
        pass
    elif "VENDEDOR" in roles and usuario.vendedor:
        stmt = stmt.where(Pedido.id_vendedor == usuario.vendedor.id_vendedor)
    else:
        stmt = stmt.join(Compra, Compra.id_compra == Pedido.id_compra).where(Compra.id_usuario == usuario.id_usuario)
    if estado:
        stmt = stmt.where(Pedido.estado == estado)
    if id_vendedor is not None:
        stmt = stmt.where(Pedido.id_vendedor == id_vendedor)
    if id_compra is not None:
        stmt = stmt.where(Pedido.id_compra == id_compra)
    return db.scalars(stmt.order_by(Pedido.id_pedido.desc()).limit(limit).offset(offset)).unique().all()


def listar_vendedor(db: Session, v: Vendedor, estado: str | None = None):
    stmt = select(Pedido).where(Pedido.id_vendedor == v.id_vendedor)
    if estado:
        stmt = stmt.where(Pedido.estado == estado)
    return db.scalars(stmt.order_by(Pedido.id_pedido.desc())).unique().all()


def listar_compras(db: Session, u: Usuario, limit: int = 50, offset: int = 0):
    stmt = select(Compra).where(Compra.id_usuario == u.id_usuario).order_by(Compra.id_compra.desc())
    return db.scalars(stmt.limit(limit).offset(offset)).unique().all()


def obtener_compra(db: Session, usuario: Usuario, id_compra: int) -> Compra:
    c = db.get(Compra, id_compra)
    if not c or (c.id_usuario != usuario.id_usuario and "ADMINISTRADOR" not in usuario.nombres_roles):
        raise NoEncontrado("Compra no encontrada")
    return c


# ---------- estados ----------
def registrar_historial(db: Session, p: Pedido, anterior, nuevo, origen, id_usuario=None, detalle=None):
    db.add(HistorialEstadoPedido(id_pedido=p.id_pedido, id_usuario_responsable=id_usuario, estado_anterior=anterior,
                                 estado_nuevo=nuevo, origen_cambio=origen, detalle=detalle))


def cambiar_estado(db: Session, p: Pedido, nuevo: str, origen: str, id_usuario=None, detalle=None):
    if nuevo not in TRANSICIONES.get(p.estado, set()):
        raise Conflicto(f"Transición no permitida: {p.estado} -> {nuevo}")
    anterior = p.estado
    p.estado = nuevo
    p.fecha_actualizacion = ahora()
    registrar_historial(db, p, anterior, nuevo, origen, id_usuario, detalle)
    comprador = p.compra.id_usuario
    textos = {ENVIADO: "ha sido enviado", ENTREGADO: "fue entregado", CANCELADO: "fue cancelado"}
    if nuevo in textos:
        notif.notificar(db, comprador, f"PEDIDO_{nuevo}", f"Su pedido #{p.id_pedido} {textos[nuevo]}",
                        id_compra=p.id_compra, id_pedido=p.id_pedido)
    log.info("pedido %s %s->%s origen=%s usuario=%s", p.id_pedido, anterior, nuevo, origen, id_usuario)


def iniciar_preparacion(db: Session, v: Vendedor, usuario: Usuario, id_pedido: int) -> Pedido:
    p = obtener_de_vendedor(db, v, id_pedido)
    cambiar_estado(db, p, EN_PREPARACION, "VENDEDOR", usuario.id_usuario)
    db.commit()
    return p


def marcar_listo(db: Session, v: Vendedor, usuario: Usuario, id_pedido: int) -> Pedido:
    p = obtener_de_vendedor(db, v, id_pedido)
    cambiar_estado(db, p, LISTO_PARA_ENVIO, "VENDEDOR", usuario.id_usuario)
    db.commit()
    return p


# ---------- compra y pago ----------
def iniciar_compra(db: Session, u: Usuario, id_direccion: int) -> Compra:
    items = carrito_service.validar_para_pago(db, u)
    d = db.get(Direccion, id_direccion)
    if not d or d.id_usuario != u.id_usuario or d.estado_direccion != "ACTIVA":
        raise NoEncontrado("Dirección no encontrada")
    for c in db.scalars(select(Compra).where(Compra.id_usuario == u.id_usuario, Compra.estado_pago == "PENDIENTE")):
        c.estado_pago = "CANCELADA"
    total = sum((p.precio * it.cantidad for it, p in items), 0)
    compra = Compra(id_usuario=u.id_usuario, id_direccion=d.id_direccion, calle_entrega=d.calle,
                    numero_exterior_entrega=d.numero_exterior, colonia_entrega=d.colonia,
                    municipio_entrega=d.municipio, estado_entrega=d.estado, codigo_postal_entrega=d.codigo_postal,
                    total=total, estado_pago="PENDIENTE")
    db.add(compra)
    db.commit()
    return compra


def pagar(db: Session, u: Usuario, id_compra: int, metodo: str, referencia: str | None):
    compra = db.get(Compra, id_compra)
    if not compra or compra.id_usuario != u.id_usuario:
        raise NoEncontrado("Compra no encontrada")
    if compra.estado_pago != "PENDIENTE":
        raise Conflicto(f"La compra no admite pago (estado {compra.estado_pago})")
    items = carrito_service.validar_para_pago(db, u)
    if sum((p.precio * it.cantidad for it, p in items), 0) != compra.total:
        raise Conflicto("El carrito cambió desde la confirmación de compra; confirme nuevamente")
    pago = pago_service.procesar_pago(db, compra, metodo, referencia)
    if pago.estado != "CONFIRMADO":
        compra.estado_pago = "RECHAZADO"
        db.commit()
        raise AppError("El pago fue rechazado", 402)
    compra.estado_pago = "CONFIRMADO"
    pedidos = _crear_pedidos(db, compra, items)
    db.commit()
    return compra, pago, pedidos


def _crear_pedidos(db: Session, compra: Compra, items):
    por_vendedor = defaultdict(list)
    for it, prod in items:
        por_vendedor[prod.id_vendedor].append((it, prod))
    ahora_ = ahora()
    pedidos = []
    for id_vendedor, lista in por_vendedor.items():
        p = Pedido(id_compra=compra.id_compra, id_vendedor=id_vendedor, estado=PENDIENTE_ENTREGA, fecha_pago=ahora_,
                   fecha_limite_envio=ahora_ + timedelta(hours=config.PLAZO_ENVIO_HORAS))
        db.add(p)
        db.flush()
        for it, prod in lista:
            db.add(DetallePedido(id_pedido=p.id_pedido, id_producto=prod.id_producto, nombre_producto_compra=prod.nombre,
                                 cantidad=it.cantidad, precio_unitario=prod.precio))
            producto_service.descontar_stock(db, prod, it.cantidad)
            db.delete(it)
        db.flush()
        db.refresh(p)
        registrar_historial(db, p, None, PENDIENTE_ENTREGA, "SISTEMA", compra.id_usuario, "Pago confirmado")
        vendedor = db.get(Vendedor, id_vendedor)
        notif.notificar(db, vendedor.id_usuario, "NUEVO_PEDIDO",
                        f"Nuevo pedido #{p.id_pedido} pendiente de entrega. Fecha límite de envío: {p.fecha_limite_envio:%d/%m/%Y %H:%M}",
                        id_compra=compra.id_compra, id_pedido=p.id_pedido)
        pedidos.append(p)
    notif.notificar(db, compra.id_usuario, "PAGO_CONFIRMADO",
                    f"Pago confirmado de la compra #{compra.id_compra}. Pedidos generados: {len(pedidos)}", id_compra=compra.id_compra)
    return pedidos


# ---------- plazos e incidencias ----------
def procesar_plazos(db: Session) -> dict:
    ahora_ = ahora()
    vencidos = recordatorios = 0
    pedidos = db.scalars(select(Pedido).where(Pedido.estado.in_(ESTADOS_PREVIOS_ENVIO), Pedido.fecha_limite_envio.is_not(None))).unique().all()
    for p in pedidos:
        if p.fecha_limite_envio < ahora_:
            if not _incumplimiento(p):
                horas = (ahora_ - p.fecha_limite_envio).total_seconds() / 3600
                inc = IncidenciaPedido(id_pedido=p.id_pedido, tipo=INCUMPLIMIENTO_ENVIO,
                                       descripcion=f"El vendedor no marcó el pedido como enviado antes de {p.fecha_limite_envio:%d/%m/%Y %H:%M}")
                db.add(inc)
                db.flush()
                db.refresh(p)
                notif.notificar_admins(db, "INCUMPLIMIENTO_ENVIO",
                                       f"Incumplimiento de envío en pedido #{p.id_pedido} (vendedor #{p.id_vendedor}, {horas:.1f} h de retraso)",
                                       id_pedido=p.id_pedido)
                notif.notificar(db, p.vendedor.id_usuario, "INCUMPLIMIENTO_ENVIO",
                                f"Venció el plazo de envío del pedido #{p.id_pedido}", id_compra=p.id_compra, id_pedido=p.id_pedido)
                vencidos += 1
        elif p.fecha_limite_envio - ahora_ <= timedelta(hours=config.RECORDATORIO_HORAS):
            ya = db.scalar(select(Notificacion.id_notificacion).where(Notificacion.id_pedido == p.id_pedido,
                                                                      Notificacion.tipo == "RECORDATORIO_ENVIO",
                                                                      Notificacion.fecha_creacion >= p.fecha_pago))
            if not ya:
                notif.notificar(db, p.vendedor.id_usuario, "RECORDATORIO_ENVIO",
                                f"El pedido #{p.id_pedido} vence el {p.fecha_limite_envio:%d/%m/%Y %H:%M}",
                                id_compra=p.id_compra, id_pedido=p.id_pedido)
                recordatorios += 1
    db.commit()
    return {"incumplimientos_registrados": vencidos, "recordatorios_enviados": recordatorios}


def contexto_incidencia(inc: IncidenciaPedido) -> dict:
    p = inc.pedido
    ahora_ = ahora()
    vencido = None
    if p.fecha_limite_envio and p.estado in ESTADOS_PREVIOS_ENVIO and p.fecha_limite_envio < ahora_:
        vencido = round((ahora_ - p.fecha_limite_envio).total_seconds() / 3600, 2)
    return {"id_pedido": p.id_pedido, "id_vendedor": p.id_vendedor, "tienda": p.vendedor.nombre_tienda,
            "id_comprador": p.compra.id_usuario, "fecha_pago": p.fecha_pago, "fecha_limite_envio": p.fecha_limite_envio,
            "estado_pedido": p.estado, "horas_desde_vencimiento": vencido,
            "historial": [{"estado_anterior": h.estado_anterior, "estado_nuevo": h.estado_nuevo, "origen": h.origen_cambio,
                           "fecha": h.fecha_cambio.isoformat(), "detalle": h.detalle} for h in p.historial]}


def listar_incidencias(db: Session, estado=None, tipo=None, id_pedido=None, limit: int | None = None, offset: int = 0):
    stmt = select(IncidenciaPedido)
    if estado:
        stmt = stmt.where(IncidenciaPedido.estado == estado)
    if tipo:
        stmt = stmt.where(IncidenciaPedido.tipo == tipo)
    if id_pedido is not None:
        stmt = stmt.where(IncidenciaPedido.id_pedido == id_pedido)
    stmt = stmt.order_by(IncidenciaPedido.id_incidencia.desc())
    if limit is not None:
        stmt = stmt.limit(limit).offset(offset)
    return db.scalars(stmt).all()


def obtener_incidencia(db: Session, id_incidencia: int) -> IncidenciaPedido:
    inc = db.get(IncidenciaPedido, id_incidencia)
    if not inc:
        raise NoEncontrado("Incidencia no encontrada")
    return inc


def resolver_incidencia(db: Session, admin: Usuario, id_incidencia: int, accion: str, resolucion: str, horas_prorroga=None):
    inc = db.get(IncidenciaPedido, id_incidencia)
    if not inc:
        raise NoEncontrado("Incidencia no encontrada")
    if inc.estado != ABIERTA:
        raise Conflicto("La incidencia ya fue resuelta")
    p = inc.pedido
    if accion == "PRORROGA":
        if inc.tipo != INCUMPLIMIENTO_ENVIO or not horas_prorroga:
            raise AppError("La prórroga aplica a incumplimientos e indica horas_prorroga")
        if p.estado not in ESTADOS_PREVIOS_ENVIO:
            raise Conflicto("El pedido ya no admite prórroga")
        p.fecha_limite_envio = max(ahora(), p.fecha_limite_envio or ahora()) + timedelta(hours=horas_prorroga)
        registrar_historial(db, p, p.estado, p.estado, "ADMIN", admin.id_usuario, f"Prórroga de {horas_prorroga} h: {resolucion}")
        notif.notificar(db, p.vendedor.id_usuario, "PRORROGA_ENVIO",
                        f"Prórroga autorizada para el pedido #{p.id_pedido}. Nuevo límite: {p.fecha_limite_envio:%d/%m/%Y %H:%M}",
                        id_compra=p.id_compra, id_pedido=p.id_pedido)
    elif accion == "CANCELAR_PEDIDO":
        if p.estado not in ESTADOS_PREVIOS_ENVIO:
            raise Conflicto("Solo pueden cancelarse pedidos aún no enviados")
        for d in p.detalles:
            prod = db.get(Producto, d.id_producto)
            producto_service.restaurar_stock(db, prod, d.cantidad)
        cambiar_estado(db, p, CANCELADO, "ADMIN", admin.id_usuario, resolucion)
        notif.notificar(db, p.vendedor.id_usuario, "PEDIDO_CANCELADO", f"El pedido #{p.id_pedido} fue cancelado por el administrador",
                        id_compra=p.id_compra, id_pedido=p.id_pedido)
    elif accion == "NOTIFICAR_VENDEDOR":
        notif.notificar(db, p.vendedor.id_usuario, "AVISO_ADMINISTRADOR", f"Pedido #{p.id_pedido}: {resolucion}"[:500],
                        id_compra=p.id_compra, id_pedido=p.id_pedido)
    inc.estado = RESUELTA
    inc.fecha_resolucion = ahora()
    inc.accion_resolucion = accion
    inc.resolucion = resolucion
    inc.id_usuario_resolutor = admin.id_usuario
    db.commit()
    return inc


# ---------- estadísticas ----------
def estadisticas_vendedor(db: Session, v: Vendedor) -> dict:
    pedidos = listar_vendedor(db, v)
    por_estado = defaultdict(int)
    ingresos = ventas = 0
    for p in pedidos:
        por_estado[p.estado] += 1
        if p.estado != CANCELADO:
            ventas += float(p.total)
        if p.estado == ENTREGADO:
            ingresos += float(p.total)
    top = db.execute(
        select(DetallePedido.nombre_producto_compra, func.sum(DetallePedido.cantidad).label("u"))
        .join(Pedido, Pedido.id_pedido == DetallePedido.id_pedido)
        .where(Pedido.id_vendedor == v.id_vendedor, Pedido.estado != CANCELADO)
        .group_by(DetallePedido.nombre_producto_compra).order_by(func.sum(DetallePedido.cantidad).desc()).limit(5)).all()
    incumplimientos = db.scalar(select(func.count(IncidenciaPedido.id_incidencia)).join(Pedido, Pedido.id_pedido == IncidenciaPedido.id_pedido)
                                .where(Pedido.id_vendedor == v.id_vendedor, IncidenciaPedido.tipo == INCUMPLIMIENTO_ENVIO))
    return {"numero_pedidos": len(pedidos), "pedidos_por_estado": dict(por_estado), "ventas_realizadas": ventas,
            "ingresos_entregados": ingresos, "productos_mas_vendidos": [{"producto": n, "unidades": int(u)} for n, u in top],
            "incumplimientos_envio": incumplimientos or 0}
