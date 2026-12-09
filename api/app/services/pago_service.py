import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import ahora
from app.models.compra import Compra
from app.models.pago import Pago
from app.utils.excepciones import AppError, Conflicto

METODOS_VALIDOS = {"TARJETA_CREDITO", "TARJETA_DEBITO", "TRANSFERENCIA", "PAYPAL", "SIMULAR_RECHAZO"}


def procesar_pago(db: Session, compra: Compra, metodo: str, referencia: str | None) -> Pago:
    if metodo not in METODOS_VALIDOS:
        raise AppError(f"Método de pago inválido. Valores: {sorted(METODOS_VALIDOS - {'SIMULAR_RECHAZO'})}")
    if referencia and db.scalar(select(Pago.id_pago).where(Pago.referencia_pago == referencia)):
        raise Conflicto("La referencia de pago ya fue utilizada")
    confirmado = metodo != "SIMULAR_RECHAZO"
    pago = Pago(
        id_compra=compra.id_compra, importe=compra.total, metodo_pago=metodo,
        estado="CONFIRMADO" if confirmado else "RECHAZADO",
        referencia_pago=referencia or f"PAY-{uuid.uuid4().hex[:16].upper()}",
        fecha_pago=ahora() if confirmado else None,
    )
    db.add(pago)
    db.flush()
    return pago
