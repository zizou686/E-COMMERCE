from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.carrito import CarritoOut, ItemIn, ItemUpdate
from app.schemas.pedido import CheckoutIn, CompraOut
from app.services import carrito_service as svc, pedido_service
from app.utils.permisos import comprador_actual

router = APIRouter(prefix="/carrito", tags=["carrito"])


@router.get("", response_model=CarritoOut)
def ver(u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.obtener(db, u)


@router.post("/items", response_model=CarritoOut)
def agregar(data: ItemIn, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.agregar(db, u, data.id_producto, data.cantidad)


@router.put("/items/{id_producto}", response_model=CarritoOut)
def actualizar(id_producto: int, data: ItemUpdate, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.actualizar(db, u, id_producto, data.cantidad)


@router.delete("/items/{id_producto}", response_model=CarritoOut)
def eliminar(id_producto: int, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.eliminar(db, u, id_producto)


@router.delete("", status_code=204)
def vaciar(u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    svc.vaciar(db, u)


@router.post("/checkout", response_model=CompraOut, status_code=201)
def checkout(data: CheckoutIn, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return pedido_service.iniciar_compra(db, u, data.id_direccion)
