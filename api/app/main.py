import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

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


_docs = config.DOCS_HABILITADOS
app = FastAPI(title="E-commerce adaptativo", version="1.0.0", lifespan=lifespan,
              docs_url="/docs" if _docs else None, redoc_url="/redoc" if _docs else None,
              openapi_url="/openapi.json" if _docs else None,
              description="API REST. Recursos en plural, verbos HTTP para las acciones, estados mediante PATCH, "
                          "errores en formato application/problem+json y versionado por prefijo /api/v1.")
registrar_handlers(app)

# CORS: solo los orígenes de la interfaz web configurados en CORS_ORIGENES (nunca "*", porque se envían cookies).
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGENES,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Content-Type", "Authorization", "X-Requested-With"],
    expose_headers=["Location"],
    max_age=600,
)


@app.middleware("http")
async def cabeceras_seguridad(request: Request, call_next):
    response = await call_next(request)
    h = response.headers
    h.setdefault("X-Content-Type-Options", "nosniff")
    h.setdefault("X-Frame-Options", "DENY")
    h.setdefault("Referrer-Policy", "no-referrer")
    h.setdefault("Cross-Origin-Opener-Policy", "same-origin")
    if request.url.path.startswith(API_PREFIX):
        # Las respuestas del API contienen datos personales: que ni el navegador ni proxies las guarden.
        h.setdefault("Cache-Control", "no-store")
        h.setdefault("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
    return response

api_v1 = APIRouter(prefix=API_PREFIX)
for r in (sesiones, usuarios, vendedores, categorias, productos, carrito, compras, pedidos, envios, incidencias,
          logistica, plazos, reportes, webhooks):
    api_v1.include_router(r.router)
app.include_router(api_v1)


@app.get("/health", tags=["sistema"])
def health():
    return {"status": "ok"}
