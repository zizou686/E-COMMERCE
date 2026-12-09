from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.schemas.producto import ProductoCreate, ProductoOut, ProductoUpdate, StockIn
from app.schemas.usuario import CategoriaOut
from app.services import producto_service as svc
from app.utils.permisos import vendedor_actual
from app.utils.seguridad import get_usuario_actual

router = APIRouter(prefix="/productos", tags=["productos"])


@router.get("", response_model=list[ProductoOut])
def catalogo(q: str | None = None, id_categoria: int | None = None, precio_min: float | None = Query(None, ge=0),
             precio_max: float | None = Query(None, ge=0), solo_disponibles: bool = False,
             edad: int | None = Query(None, ge=0, le=120), limit: int = Query(50, ge=1, le=200), offset: int = Query(0, ge=0),
             u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.listar_catalogo(db, u, q, id_categoria, precio_min, precio_max, solo_disponibles, edad, limit, offset)


@router.get("/recomendados", response_model=list[ProductoOut])
def recomendados(limit: int = Query(20, ge=1, le=100), u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.recomendados(db, u, limit)


@router.get("/categorias", response_model=list[CategoriaOut])
def categorias(u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.listar_categorias(db)


@router.get("/vendedor/mis-productos", response_model=list[ProductoOut])
def mis_productos(estado: str | None = None, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return [svc.serializar(p) for p in svc.listar_propios(db, v, estado)]


@router.get("/vendedor/alertas-inventario", response_model=list[ProductoOut])
def alertas(v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return [svc.serializar(p) for p in svc.alertas_inventario(db, v)]


@router.post("", response_model=ProductoOut, status_code=201)
def crear(data: ProductoCreate, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.crear(db, v, data))


@router.get("/{id_producto}", response_model=ProductoOut)
def detalle(id_producto: int, u: Usuario = Depends(get_usuario_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.obtener_visible(db, id_producto, u), u, True)


@router.put("/{id_producto}", response_model=ProductoOut)
def actualizar(id_producto: int, data: ProductoUpdate, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.actualizar(db, v, id_producto, data))


@router.post("/{id_producto}/enviar-revision", response_model=ProductoOut)
def enviar_revision(id_producto: int, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.enviar_revision(db, v, id_producto))


@router.post("/{id_producto}/desactivar", response_model=ProductoOut)
def desactivar(id_producto: int, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.desactivar(db, v, id_producto))


@router.post("/{id_producto}/reactivar", response_model=ProductoOut)
def reactivar(id_producto: int, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.reactivar(db, v, id_producto))


@router.patch("/{id_producto}/stock", response_model=ProductoOut)
def stock(id_producto: int, data: StockIn, v: Vendedor = Depends(vendedor_actual), db: Session = Depends(get_db)):
    return svc.serializar(svc.ajustar_stock(db, v, id_producto, data.stock, data.stock_minimo))
