from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.schemas.usuario import CategoriaIn, CategoriaOut
from app.services import producto_service as svc
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import admin_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/categorias", tags=["categorias"])


@router.get("", response_model=list[CategoriaOut])
def listar(p: Paginacion = Depends(), _: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return p.rebanar(svc.listar_categorias(db))


@router.post("", response_model=CategoriaOut, status_code=201, name="crear_categoria", summary="Crear categoría (admin)")
def crear(data: CategoriaIn, request: Request, response: Response, _: Usuario = Depends(admin_actual),
          db: Session = Depends(get_db)):
    c = svc.crear_categoria(db, data)
    establecer_location(request, response, "obtener_categoria", id_categoria=c.id_categoria)
    return c


@router.get("/{id_categoria}", response_model=CategoriaOut, name="obtener_categoria")
def obtener(id_categoria: int, _: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.obtener_categoria(db, id_categoria)
