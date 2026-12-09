from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.carrito import CarritoItemOut, CarritoOut, ItemIn, ItemUpdate
from app.services import carrito_service as svc
from app.utils.excepciones import NoEncontrado
from app.utils.http import establecer_location
from app.utils.permisos import comprador_actual

router = APIRouter(prefix="/carrito", tags=["carrito"])


@router.get("", response_model=CarritoOut)
def ver(u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    return svc.obtener(db, u)


@router.delete("", status_code=204, summary="Vaciar el carrito")
def vaciar(u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    svc.vaciar(db, u)


@router.post("/items", response_model=CarritoOut, status_code=201, name="agregar_item",
             summary="Agregar un producto al carrito (suma si ya existía)")
def agregar(data: ItemIn, request: Request, response: Response, u: Usuario = Depends(comprador_actual),
            db: Session = Depends(get_db)):
    carrito = svc.agregar(db, u, data.id_producto, data.cantidad)
    establecer_location(request, response, "obtener_item", id_producto=data.id_producto)
    return carrito


@router.get("/items/{id_producto}", response_model=CarritoItemOut, name="obtener_item")
def obtener_item(id_producto: int, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    for item in svc.obtener(db, u)["items"]:
        if item["id_producto"] == id_producto:
            return item
    raise NoEncontrado("El producto no está en el carrito")


@router.put("/items/{id_producto}", response_model=CarritoOut, summary="Fijar la cantidad de un producto")
def reemplazar_item(id_producto: int, data: ItemUpdate, u: Usuario = Depends(comprador_actual),
                    db: Session = Depends(get_db)):
    return svc.actualizar(db, u, id_producto, data.cantidad)


@router.delete("/items/{id_producto}", status_code=204, summary="Quitar un producto del carrito")
def eliminar_item(id_producto: int, u: Usuario = Depends(comprador_actual), db: Session = Depends(get_db)):
    svc.eliminar(db, u, id_producto)
