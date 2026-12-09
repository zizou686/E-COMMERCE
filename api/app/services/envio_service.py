import logging
import uuid
from datetime import date, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import config
from app.config import ahora
from app.models.calendario_laboral import CalendarioLaboral
from app.models.direccion import Direccion
from app.models.envio import Envio, ORDEN_SIMULADOR, SIM_ENVIADO, SIM_ENTREGADO
from app.models.incidencia_pedido import IncidenciaPedido, ERROR_INTEGRACION, ABIERTA
from app.models.pedido import Pedido, LISTO_PARA_ENVIO, ENVIADO, ENTREGADO
from app.models.prefijo_postal import PrefijoPostal
from app.models.ruta_postal import RutaPostal
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.services import notificacion_service as notif
from app.services import pedido_service
from app.utils.excepciones import AppError, Conflicto, ErrorIntegracion, NoEncontrado, Prohibido

log = logging.getLogger("trazabilidad.envios")
TIPO_ENVIO = "ESTANDAR"


def es_dia_laboral(db: Session, dia: date) -> bool:
    cal = db.get(CalendarioLaboral, dia)
    if cal is not None:
        return cal.es_laboral
    return dia.weekday() < 5


def calcular_fecha_estimada(db: Session, desde: date, dias: int) -> date:
    fecha, restantes = desde, dias
    while restantes > 0:
        fecha += timedelta(days=1)
        if es_dia_laboral(db, fecha):
            restantes -= 1
    return fecha


def resolver_ruta(db: Session, cp_origen: str, cp_destino: str):
    po = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == cp_origen[:3], PrefijoPostal.activo.is_(True)))
    pd = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == cp_destino[:3], PrefijoPostal.activo.is_(True)))
    if po and pd:
        r = db.scalar(select(RutaPostal).where(RutaPostal.id_prefijo_origen == po.id_prefijo,
                                               RutaPostal.id_prefijo_destino == pd.id_prefijo, RutaPostal.activa.is_(True)))
        if r:
            return r.id_ruta, r.dias_estimados
    return None, config.DIAS_DEFAULT_ENVIO


def enviar_a_simulador(payload: dict) -> dict:
    if not config.SIMULADOR_URL:
        return {"envioId": f"SIM-{payload['pedidoId']}-{uuid.uuid4().hex[:8].upper()}"}
    try:
        r = httpx.post(f"{config.SIMULADOR_URL.rstrip('/')}/envios", json=payload, timeout=10,
                       headers={"X-API-Key": config.SIMULADOR_API_KEY})
        r.raise_for_status()
        data = r.json()
        if not data.get("envioId"):
            raise ValueError("Respuesta sin envioId")
        return data
    except Exception as exc:
        raise ErrorIntegracion(f"Comunicación con la paquetería fallida: {exc}")


def _registrar_error_integracion(db: Session, p: Pedido, detalle: str):
    abierta = db.scalar(select(IncidenciaPedido.id_incidencia).where(
        IncidenciaPedido.id_pedido == p.id_pedido, IncidenciaPedido.tipo == ERROR_INTEGRACION, IncidenciaPedido.estado == ABIERTA))
    if not abierta:
        db.add(IncidenciaPedido(id_pedido=p.id_pedido, tipo=ERROR_INTEGRACION, descripcion=detalle[:2000]))
    notif.notificar_admins(db, "ERROR_INTEGRACION", f"Envío no registrado para pedido #{p.id_pedido}: {detalle}"[:500], id_pedido=p.id_pedido)
    db.commit()


def marcar_enviado(db: Session, v: Vendedor, usuario: Usuario, id_pedido: int) -> Pedido:
    p = pedido_service.obtener_de_vendedor(db, v, id_pedido)
    if p.estado != LISTO_PARA_ENVIO:
        raise Conflicto("Solo un pedido en LISTO_PARA_ENVIO puede marcarse como enviado")
    if p.envio is not None:
        raise Conflicto("El pedido ya tiene un envío registrado")
    origen = db.scalar(select(Direccion).where(Direccion.id_usuario == v.id_usuario, Direccion.estado_direccion == "ACTIVA")
                       .order_by(Direccion.es_principal.desc(), Direccion.id_direccion))
    if not origen:
        raise AppError("El vendedor debe registrar una dirección de origen antes de enviar")
    cp_origen, cp_destino = origen.codigo_postal, p.compra.codigo_postal_entrega
    ahora_ = ahora()
    id_ruta, dias = resolver_ruta(db, cp_origen, cp_destino)
    estimada = calcular_fecha_estimada(db, ahora_.date(), dias)
    payload = {"pedidoId": p.id_pedido, "fechaEnvio": ahora_.isoformat(timespec="seconds"), "fechaEstimada": estimada.isoformat(),
               "codigoPostalOrigen": cp_origen, "codigoPostalDestino": cp_destino, "estado": ENVIADO}
    try:
        respuesta = enviar_a_simulador(payload)
    except ErrorIntegracion as exc:
        log.error("fallo API paquetería pedido=%s: %s", p.id_pedido, exc.detail)
        _registrar_error_integracion(db, p, exc.detail)
        raise ErrorIntegracion("El registro del envío no pudo completarse; intente nuevamente")
    db.add(Envio(id_pedido=p.id_pedido, id_envio_externo=str(respuesta["envioId"]), id_direccion_origen=origen.id_direccion,
                 id_ruta=id_ruta, tipo_envio=TIPO_ENVIO, codigo_postal_origen=cp_origen, codigo_postal_destino=cp_destino,
                 dias_estimados=dias, fecha_envio=ahora_, fecha_estimada_entrega=estimada, estado=SIM_ENVIADO))
    pedido_service.cambiar_estado(db, p, ENVIADO, "VENDEDOR", usuario.id_usuario,
                                  f"Envío registrado. Estimada: {estimada.isoformat()}")
    db.commit()
    db.refresh(p)
    return p


def obtener_envio_autorizado(db: Session, usuario: Usuario, id_pedido: int) -> Envio:
    p = pedido_service.obtener_autorizado(db, id_pedido, usuario)
    if not p.envio:
        raise NoEncontrado("El pedido aún no tiene información de envío")
    return p.envio


def _problema(db: Session, tipo: str, mensaje: str, id_pedido=None):
    log.warning("integración %s: %s", tipo, mensaje)
    notif.notificar_admins(db, tipo, mensaje, id_pedido=id_pedido)
    db.commit()


def recibir_estado_simulador(db: Session, pedido_id: int, envio_id: str, estado: str) -> dict:
    if estado not in ORDEN_SIMULADOR:
        _problema(db, "ERROR_INTEGRACION", f"Estado desconocido '{estado}' recibido para pedido {pedido_id}")
        raise AppError("Estado de paquetería inválido", 422)
    p = db.get(Pedido, pedido_id)
    if not p or not p.envio:
        _problema(db, "ERROR_INTEGRACION", f"Notificación para pedido/envío inexistente: pedido {pedido_id}, envío {envio_id}")
        raise NoEncontrado("Pedido o envío no encontrado")
    e = p.envio
    if e.id_envio_externo != envio_id:
        _problema(db, "ERROR_INTEGRACION", f"El envío {envio_id} no corresponde al pedido {pedido_id}", p.id_pedido)
        raise Conflicto("El identificador de envío no corresponde al pedido")
    if ORDEN_SIMULADOR[estado] == ORDEN_SIMULADOR[e.estado]:
        _problema(db, "EVENTO_DUPLICADO", f"Evento duplicado '{estado}' para pedido {pedido_id}", p.id_pedido)
        return {"pedido_id": p.id_pedido, "estado_pedido": p.estado, "estado_envio": e.estado, "duplicado": True}
    if ORDEN_SIMULADOR[estado] < ORDEN_SIMULADOR[e.estado]:
        _problema(db, "ERROR_INTEGRACION", f"Retroceso de estado '{e.estado}' -> '{estado}' en pedido {pedido_id}", p.id_pedido)
        raise Conflicto("Información inconsistente: el estado retrocede")
    if p.estado != ENVIADO:
        _problema(db, "ERROR_INTEGRACION", f"Pedido {pedido_id} en estado {p.estado} no admite actualizaciones de paquetería", p.id_pedido)
        raise Conflicto("El pedido no está en estado ENVIADO")
    e.estado = estado
    if estado == SIM_ENTREGADO:
        e.fecha_entrega_real = ahora()
        pedido_service.cambiar_estado(db, p, ENTREGADO, "API_PAQUETERIA", None, f"Entrega confirmada por simulador (envío {envio_id})")
    db.commit()
    return {"pedido_id": p.id_pedido, "estado_pedido": p.estado, "estado_envio": e.estado, "duplicado": False}


def listar_envios(db: Session, estado: str | None = None, retrasados: bool = False, limit: int = 50, offset: int = 0):
    stmt = select(Envio)
    if estado:
        stmt = stmt.where(Envio.estado == estado)
    if retrasados:
        stmt = stmt.where(Envio.estado != SIM_ENTREGADO, Envio.fecha_estimada_entrega < ahora().date())
    return db.scalars(stmt.order_by(Envio.id_envio.desc()).limit(limit).offset(offset)).all()


def supervision_integracion(db: Session) -> dict:
    hoy = ahora().date()
    sin_confirmar = db.scalars(select(Envio).where(Envio.estado != SIM_ENTREGADO, Envio.fecha_estimada_entrega < hoy)).all()
    errores = db.scalars(select(IncidenciaPedido).where(IncidenciaPedido.tipo == ERROR_INTEGRACION, IncidenciaPedido.estado == ABIERTA)).all()
    return {"envios_sin_confirmacion_vencidos": sin_confirmar, "errores_abiertos": errores}
