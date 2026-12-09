"""Compras (antes 'checkout') y sus pagos. El pago es un recurso hijo que se CREA, no una acción 'pagar'."""
from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.pedido import CheckoutIn, CompraOut, PagarIn, PagoOut, PagoResultadoOut
from app.services import pedido_service as svc
from app.utils.excepciones import NoEncontrado
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import comprador_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/compras", tags=["compras"])


@router.post("", response_model=CompraOut, status_code=201, name="crear_compra",
             summary="Confirmar el carrito y generar una compra pendiente de pago")
def crear(data: CheckoutIn, request: Request, response: Response, u: Usuario = Depends(comprador_actual),
          db: Session = Depends(get_db)):
    compra = svc.iniciar_compra(db, u, data.id_direccion)
    establecer_location(request, response, "obtener_compra", id_compra=compra.id_compra)
    return compra


@router.get("", response_model=list[CompraOut])
def listar(p: Paginacion = Depends(), u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.listar_compras(db, u, p.limit, p.offset)


@router.get("/{id_compra}", response_model=CompraOut, name="obtener_compra")
def obtener(id_compra: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.obtener_compra(db, u, id_compra)


@router.get("/{id_compra}/pagos", response_model=list[PagoOut])
def listar_pagos(id_compra: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return sorted(svc.obtener_compra(db, u, id_compra).pagos, key=lambda x: x.id_pago)


@router.post("/{id_compra}/pagos", response_model=PagoResultadoOut, status_code=201, name="crear_pago",
             summary="Registrar el pago de una compra",
             description="Responde 201 con el pago confirmado y los pedidos generados (uno por vendedor). "
                         "Un pago rechazado responde 402 Payment Required.")
def crear_pago(id_compra: int, data: PagarIn, request: Request, response: Response,
               u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    compra, pago, pedidos = svc.pagar(db, u, id_compra, data.metodo_pago, data.referencia_pago)
    establecer_location(request, response, "obtener_pago", id_compra=compra.id_compra, id_pago=pago.id_pago)
    return {"compra": compra, "pago": pago, "pedidos": [svc.resumen(p) for p in pedidos]}


@router.get("/{id_compra}/pagos/{id_pago}", response_model=PagoOut, name="obtener_pago")
def obtener_pago(id_compra: int, id_pago: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    for pago in svc.obtener_compra(db, u, id_compra).pagos:
        if pago.id_pago == id_pago:
            return pago
    raise NoEncontrado("Pago no encontrado")
