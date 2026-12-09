import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI

from app import config
from app.database import SessionLocal, init_db
from app.routers import (carrito, categorias, compras, envios, incidencias, logistica, pedidos, plazos, productos,
                         reportes, sesiones, usuarios, vendedores, webhooks)
from app.utils.excepciones import registrar_handlers

logging.basicConfig(level=logging.INFO)

API_PREFIX = "/api/v1"


def _revisar_plazos():
    from app.services import pedido_service
    with SessionLocal() as db:
        pedido_service.procesar_plazos(db)


async def _ciclo_plazos():
    while True:
        await asyncio.sleep(config.PLAZOS_INTERVALO_SEGUNDOS)
        try:
            await asyncio.to_thread(_revisar_plazos)
        except Exception:
            logging.exception("Error al procesar plazos")


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    tarea = asyncio.create_task(_ciclo_plazos()) if config.PLAZOS_INTERVALO_SEGUNDOS > 0 else None
    yield
    if tarea:
        tarea.cancel()


app = FastAPI(title="E-commerce adaptativo", version="1.0.0", lifespan=lifespan,
              description="API REST. Recursos en plural, verbos HTTP para las acciones, estados mediante PATCH, "
                          "errores en formato application/problem+json y versionado por prefijo /api/v1.")
registrar_handlers(app)

api_v1 = APIRouter(prefix=API_PREFIX)
for r in (sesiones, usuarios, vendedores, categorias, productos, carrito, compras, pedidos, envios, incidencias,
          logistica, plazos, reportes, webhooks):
    api_v1.include_router(r.router)
app.include_router(api_v1)


@app.get("/health", tags=["sistema"])
def health():
    return {"status": "ok"}
