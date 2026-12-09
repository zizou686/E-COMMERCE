from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.usuario import (DireccionIn, DireccionOut, InteresesIn, NotificacionOut, PreferenciasIn,
                                 UsuarioOut, UsuarioUpdate)
from app.services import notificacion_service, usuario_service
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/usuarios", tags=["usuarios"])


@router.get("/me", response_model=UsuarioOut)
def mi_perfil(u: Usuario = Depends(get_usuario_actual)):
    return usuario_service.serializar(u)


@router.put("/me", response_model=UsuarioOut)
def actualizar_perfil(data: UsuarioUpdate, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.actualizar_perfil(db, u, data))


@router.put("/me/intereses", response_model=UsuarioOut)
def intereses(data: InteresesIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.establecer_intereses(db, u, data.categorias))


@router.put("/me/preferencias", response_model=UsuarioOut)
def preferencias(data: PreferenciasIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.serializar(usuario_service.establecer_preferencias(db, u, data.preferencias))


@router.get("/me/direcciones", response_model=list[DireccionOut])
def direcciones(u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.listar_direcciones(db, u)


@router.post("/me/direcciones", response_model=DireccionOut, status_code=201)
def crear_direccion(data: DireccionIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.crear_direccion(db, u, data)


@router.put("/me/direcciones/{id_direccion}", response_model=DireccionOut)
def actualizar_direccion(id_direccion: int, data: DireccionIn, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return usuario_service.actualizar_direccion(db, u, id_direccion, data)


@router.delete("/me/direcciones/{id_direccion}", status_code=204)
def eliminar_direccion(id_direccion: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    usuario_service.eliminar_direccion(db, u, id_direccion)


@router.get("/me/notificaciones", response_model=list[NotificacionOut])
def notificaciones(solo_no_leidas: bool = False, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return notificacion_service.listar(db, u, solo_no_leidas)


@router.post("/me/notificaciones/{id_notificacion}/leer", response_model=NotificacionOut)
def leer_notificacion(id_notificacion: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return notificacion_service.marcar_leida(db, u, id_notificacion)
