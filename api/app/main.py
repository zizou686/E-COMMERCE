import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app import config
from app.database import SessionLocal, init_db
from app.routers import admin, auth, carrito, envios, pedidos, productos, usuarios
from app.utils.excepciones import registrar_handlers

logging.basicConfig(level=logging.INFO)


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


app = FastAPI(title="E-commerce adaptativo", version="1.0.0", lifespan=lifespan)
registrar_handlers(app)
for r in (auth, usuarios, productos, carrito, pedidos, envios, admin):
    app.include_router(r.router)


@app.get("/health", tags=["sistema"])
def health():
    return {"status": "ok"}
