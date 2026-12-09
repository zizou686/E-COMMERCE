"""Configuración logística (administrador): prefijos postales, rutas postales y calendario laboral."""
from datetime import date

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.calendario_laboral import CalendarioLaboral
from app.models.prefijo_postal import PrefijoPostal
from app.models.ruta_postal import RutaPostal
from app.schemas.envio import CalendarioOut, CalendarioPut, PrefijoIn, PrefijoOut, RutaIn, RutaOut, RutaPatch
from app.utils.excepciones import Conflicto, NoEncontrado
from app.utils.http import Paginacion, establecer_location
from app.utils.permisos import admin_actual

router = APIRouter(tags=["logistica"], dependencies=[Depends(admin_actual)])


# ---------- prefijos postales ----------
@router.post("/prefijos-postales", response_model=PrefijoOut, status_code=201, name="crear_prefijo")
def crear_prefijo(data: PrefijoIn, request: Request, response: Response, db: Session = Depends(get_db)):
    if db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo)):
        raise Conflicto("El prefijo ya existe")
    p = PrefijoPostal(**data.model_dump())
    db.add(p)
    db.commit()
    establecer_location(request, response, "obtener_prefijo", id_prefijo=p.id_prefijo)
    return p


@router.get("/prefijos-postales", response_model=list[PrefijoOut])
def listar_prefijos(p: Paginacion = Depends(), db: Session = Depends(get_db)):
    stmt = select(PrefijoPostal).order_by(PrefijoPostal.prefijo).limit(p.limit).offset(p.offset)
    return db.scalars(stmt).all()


@router.get("/prefijos-postales/{id_prefijo}", response_model=PrefijoOut, name="obtener_prefijo")
def obtener_prefijo(id_prefijo: int, db: Session = Depends(get_db)):
    pref = db.get(PrefijoPostal, id_prefijo)
    if not pref:
        raise NoEncontrado("Prefijo no encontrado")
    return pref


# ---------- rutas postales ----------
def _ruta_out(r: RutaPostal) -> dict:
    return {"id_ruta": r.id_ruta, "prefijo_origen": r.prefijo_origen.prefijo, "prefijo_destino": r.prefijo_destino.prefijo,
            "dias_estimados": r.dias_estimados, "activa": r.activa}


def _ruta(db: Session, id_ruta: int) -> RutaPostal:
    r = db.get(RutaPostal, id_ruta)
    if not r:
        raise NoEncontrado("Ruta no encontrada")
    return r


@router.post("/rutas-postales", response_model=RutaOut, status_code=201, name="crear_ruta")
def crear_ruta(data: RutaIn, request: Request, response: Response, db: Session = Depends(get_db)):
    po = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo_origen))
    pd = db.scalar(select(PrefijoPostal).where(PrefijoPostal.prefijo == data.prefijo_destino))
    if not po or not pd:
        raise NoEncontrado("Prefijo de origen o destino no registrado")
    existente = db.scalar(select(RutaPostal).where(RutaPostal.id_prefijo_origen == po.id_prefijo,
                                                   RutaPostal.id_prefijo_destino == pd.id_prefijo))
    if existente:
        raise Conflicto(f"La ruta ya existe (id {existente.id_ruta}); modifíquela con PATCH /rutas-postales/{existente.id_ruta}")
    r = RutaPostal(id_prefijo_origen=po.id_prefijo, id_prefijo_destino=pd.id_prefijo,
                   dias_estimados=data.dias_estimados, activa=data.activa)
    db.add(r)
    db.commit()
    db.refresh(r)
    establecer_location(request, response, "obtener_ruta", id_ruta=r.id_ruta)
    return _ruta_out(r)


@router.get("/rutas-postales", response_model=list[RutaOut])
def listar_rutas(p: Paginacion = Depends(), db: Session = Depends(get_db)):
    stmt = select(RutaPostal).order_by(RutaPostal.id_ruta).limit(p.limit).offset(p.offset)
    return [_ruta_out(r) for r in db.scalars(stmt)]


@router.get("/rutas-postales/{id_ruta}", response_model=RutaOut, name="obtener_ruta")
def obtener_ruta(id_ruta: int, db: Session = Depends(get_db)):
    return _ruta_out(_ruta(db, id_ruta))


@router.patch("/rutas-postales/{id_ruta}", response_model=RutaOut, summary="Modificar días estimados o estado de una ruta")
def modificar_ruta(id_ruta: int, data: RutaPatch, db: Session = Depends(get_db)):
    r = _ruta(db, id_ruta)
    for campo, valor in data.model_dump(exclude_unset=True).items():
        if valor is not None:
            setattr(r, campo, valor)
    db.commit()
    return _ruta_out(r)


# ---------- calendario laboral (la clave natural es la fecha → PUT idempotente) ----------
@router.put("/calendario-laboral/{fecha}", response_model=CalendarioOut, name="definir_dia",
            summary="Definir si una fecha es laboral",
            description="Crea (201) o reemplaza (200) el registro de esa fecha.")
def definir_dia(fecha: date, data: CalendarioPut, response: Response, db: Session = Depends(get_db)):
    c = db.get(CalendarioLaboral, fecha)
    if c:
        c.es_laboral, c.descripcion = data.es_laboral, data.descripcion
    else:
        c = CalendarioLaboral(fecha=fecha, es_laboral=data.es_laboral, descripcion=data.descripcion)
        db.add(c)
        response.status_code = 201
    db.commit()
    return c


@router.get("/calendario-laboral", response_model=list[CalendarioOut])
def listar_calendario(desde: date | None = None, hasta: date | None = None, p: Paginacion = Depends(),
                      db: Session = Depends(get_db)):
    stmt = select(CalendarioLaboral)
    if desde:
        stmt = stmt.where(CalendarioLaboral.fecha >= desde)
    if hasta:
        stmt = stmt.where(CalendarioLaboral.fecha <= hasta)
    return db.scalars(stmt.order_by(CalendarioLaboral.fecha).limit(p.limit).offset(p.offset)).all()


@router.get("/calendario-laboral/{fecha}", response_model=CalendarioOut)
def obtener_dia(fecha: date, db: Session = Depends(get_db)):
    c = db.get(CalendarioLaboral, fecha)
    if not c:
        raise NoEncontrado("No hay registro para esa fecha (se aplica la regla lunes a viernes)")
    return c
