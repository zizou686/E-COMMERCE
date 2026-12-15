from typing import Any

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.usuario import (DecisionVendedorIn, EstadoIn, SolicitudVendedorIn,
                                 SolicitudVendedorOut, VendedorCreate, VendedorOut)
from app.services import pedido_service, usuario_service
from app.utils.excepciones import NoEncontrado
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import admin_actual, es_admin
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/vendedores", tags=["vendedores"])


def _vendedor_accesible(db: Session, usuario: Usuario, id_vendedor: int):
    """Admin accede a cualquiera; un vendedor solo a sí mismo (si no, 404 para no revelar existencia)."""
    v = usuario_service.obtener_vendedor(db, id_vendedor)
    if es_admin(usuario) or (usuario.vendedor and usuario.vendedor.id_vendedor == v.id_vendedor):
        return v
    raise NoEncontrado("Vendedor no encontrado")


@router.post("", response_model=VendedorOut, status_code=201, name="crear_vendedor", summary="Dar de alta un vendedor (admin)")
def crear(data: VendedorCreate, request: Request, response: Response, _: Usuario = Depends(admin_actual),
          db: Session = Depends(get_db)):
    u = usuario_service.crear_vendedor(db, data)
    establecer_location(request, response, "obtener_vendedor", id_vendedor=u.vendedor.id_vendedor)
    return usuario_service.serializar_vendedor(u.vendedor)


@router.post("/solicitudes", response_model=SolicitudVendedorOut, status_code=201,
             summary="Solicitar una cuenta de vendedor (público)")
def solicitar(data: SolicitudVendedorIn, db: Session = Depends(get_db)):
    usuario_service.solicitar_vendedor(db, data)
    return SolicitudVendedorOut()


@router.patch("/{id_vendedor}/solicitud", response_model=VendedorOut, summary="Autorizar o rechazar una solicitud (admin)")
def resolver_solicitud(id_vendedor: int, data: DecisionVendedorIn, _: Usuario = Depends(admin_actual),
                       db: Session = Depends(get_db)):
    return usuario_service.serializar_vendedor(usuario_service.resolver_solicitud_vendedor(db, id_vendedor, data.estado))


@router.get("", response_model=list[VendedorOut], summary="Listar vendedores (admin)")
def listar(estado: str | None = None, p: Paginacion = Depends(), _: Usuario = Depends(admin_actual),
           db: Session = Depends(get_db)):
    return [usuario_service.serializar_vendedor(v) for v in usuario_service.listar_vendedores(db, estado, p.limit, p.offset)]


@router.get("/{id_vendedor}", response_model=VendedorOut, name="obtener_vendedor")
def obtener(id_vendedor: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar_vendedor(_vendedor_accesible(db, u, id_vendedor))


@router.patch("/{id_vendedor}", response_model=VendedorOut, summary="Cambiar el estado de un vendedor (admin)")
def modificar(id_vendedor: int, data: EstadoIn, _: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar_vendedor(usuario_service.cambiar_estado_vendedor(db, id_vendedor, data.estado))


@router.get("/{id_vendedor}/estadisticas", response_model=dict[str, Any], summary="Estadísticas de ventas del vendedor")
def estadisticas(id_vendedor: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return pedido_service.estadisticas_vendedor(db, _vendedor_accesible(db, u, id_vendedor))
