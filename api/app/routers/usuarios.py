from typing import Any

from fastapi import APIRouter, Depends, Query, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.auth import RegistroIn
from app.schemas.producto import ProductoOut
from app.schemas.usuario import (CategoriaOut, DireccionIn, DireccionOut, EstadoIn, InteresesIn, NotificacionOut,
                                 NotificacionPatch, UsuarioOut, UsuarioUpdate)
from app.services import auth_service, notificacion_service, producto_service, usuario_service
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import admin_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


# ---------- colección ----------
@router.post("", response_model=UsuarioOut, status_code=201, name="crear_usuario", summary="Registrar un comprador")
def registrar(data: RegistroIn, request: Request, response: Response, db: Session = Depends(get_db)):
    u = auth_service.registrar_comprador(db, data)
    establecer_location(request, response, "obtener_usuario", id_usuario=u.id_usuario)
    return usuario_service.serializar(u)


@router.get("", response_model=list[UsuarioOut], summary="Listar usuarios (admin)")
def listar(rol: str | None = None, estado: str | None = None, p: Paginacion = Depends(),
           _: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return [usuario_service.serializar(u) for u in usuario_service.listar_usuarios(db, rol, estado, p.limit, p.offset)]


# ---------- usuario autenticado: /usuarios/me (declarado antes de /{id_usuario}) ----------
@router.get("/me", response_model=UsuarioOut)
def mi_perfil(u: Usuario = Depends(get_usuario_actual)):
    return usuario_service.serializar(u)


@router.patch("/me", response_model=UsuarioOut, summary="Actualizar parcialmente mi perfil")
def actualizar_perfil(data: UsuarioUpdate, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.actualizar_perfil(db, u, data))


@router.get("/me/intereses", response_model=list[CategoriaOut])
def ver_intereses(u: Usuario = Depends(get_usuario_actual)):
    return list(u.intereses)


@router.put("/me/intereses", response_model=list[CategoriaOut], summary="Reemplazar mis intereses")
def reemplazar_intereses(data: InteresesIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return list(usuario_service.establecer_intereses(db, u, data.categorias).intereses)


@router.get("/me/preferencias", response_model=dict[str, Any])
def ver_preferencias(u: Usuario = Depends(get_usuario_actual)):
    return u.preferencias_interfaz or {}


@router.patch("/me/preferencias", response_model=dict[str, Any], summary="Fusionar preferencias de interfaz")
def actualizar_preferencias(preferencias: dict[str, Any], u: Usuario = Depends(get_usuario_actual),
                            db: Session = Depends(get_db)):
    return usuario_service.establecer_preferencias(db, u, preferencias).preferencias_interfaz


@router.get("/me/recomendaciones", response_model=list[ProductoOut], summary="Productos recomendados para mí")
def recomendaciones(limit: int = Query(20, ge=1, le=100), u: Usuario = Depends(get_usuario_actual),
                    db: Session = Depends(get_db)):
    return producto_service.recomendados(db, u, limit)


# ---------- direcciones ----------
@router.get("/me/direcciones", response_model=list[DireccionOut])
def listar_direcciones(p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return p.rebanar(usuario_service.listar_direcciones(db, u))


@router.post("/me/direcciones", response_model=DireccionOut, status_code=201, name="crear_direccion")
def crear_direccion(data: DireccionIn, request: Request, response: Response,
                    u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    d = usuario_service.crear_direccion(db, u, data)
    establecer_location(request, response, "obtener_direccion", id_direccion=d.id_direccion)
    return d


@router.get("/me/direcciones/{id_direccion}", response_model=DireccionOut, name="obtener_direccion")
def obtener_direccion(id_direccion: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.obtener_direccion(db, u, id_direccion)


@router.put("/me/direcciones/{id_direccion}", response_model=DireccionOut, summary="Reemplazar una dirección")
def reemplazar_direccion(id_direccion: int, data: DireccionIn, u: Usuario = Depends(get_usuario_actual),
                         db: Session = Depends(get_db)):
    return usuario_service.actualizar_direccion(db, u, id_direccion, data)


@router.delete("/me/direcciones/{id_direccion}", status_code=204)
def eliminar_direccion(id_direccion: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    usuario_service.eliminar_direccion(db, u, id_direccion)


# ---------- notificaciones ----------
@router.get("/me/notificaciones", response_model=list[NotificacionOut])
def listar_notificaciones(leida: bool | None = Query(None, description="Filtra por leídas / no leídas"),
                          p: Paginacion = Depends(), u: Usuario = Depends(get_usuario_actual),
                          db: Session = Depends(get_db)):
    return notificacion_service.listar(db, u, leida, p.limit, p.offset)


@router.patch("/me/notificaciones/{id_notificacion}", response_model=NotificacionOut,
              summary="Marcar una notificación como leída")
def modificar_notificacion(id_notificacion: int, data: NotificacionPatch, u: Usuario = Depends(get_usuario_actual),
                           db: Session = Depends(get_db)):
    return notificacion_service.marcar_leida(db, u, id_notificacion)


# ---------- administración por id ----------
@router.get("/{id_usuario}", response_model=UsuarioOut, name="obtener_usuario", summary="Ver un usuario (admin)")
def obtener(id_usuario: int, _: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.obtener_usuario(db, id_usuario))


@router.patch("/{id_usuario}", response_model=UsuarioOut, summary="Cambiar el estado de un usuario (admin)")
def modificar(id_usuario: int, data: EstadoIn, admin: Usuario = Depends(admin_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.cambiar_estado_usuario(db, id_usuario, data.estado, admin))
