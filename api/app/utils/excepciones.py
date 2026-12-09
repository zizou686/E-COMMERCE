from http import HTTPStatus

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class AppError(Exception):
    """Error de regla de negocio / petición semánticamente inválida (422 por defecto)."""
    status_code = 422

    def __init__(self, detail="Solicitud inválida", status_code=None):
        self.detail = detail
        if status_code:
            self.status_code = status_code
        super().__init__(detail)


class NoAutorizado(AppError):
    status_code = 401


class Prohibido(AppError):
    status_code = 403


class NoEncontrado(AppError):
    status_code = 404


class Conflicto(AppError):
    status_code = 409


class ErrorIntegracion(AppError):
    status_code = 502


def problema(status: int, detail, errores: list | None = None, headers: dict | None = None) -> JSONResponse:
    """Formato de error único para toda la API (estilo RFC 9457 'problem details')."""
    cuerpo = {"type": "about:blank", "title": HTTPStatus(status).phrase, "status": status, "detail": detail}
    if errores:
        cuerpo["errors"] = errores
    return JSONResponse(status_code=status, content=cuerpo, media_type="application/problem+json", headers=headers)


def registrar_handlers(app: FastAPI):
    @app.exception_handler(AppError)
    async def _app_error(request: Request, exc: AppError):
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == 401 else None
        return problema(exc.status_code, exc.detail, headers=headers)

    @app.exception_handler(RequestValidationError)
    async def _validacion(request: Request, exc: RequestValidationError):
        errores = [{"campo": ".".join(str(x) for x in e["loc"]), "mensaje": e["msg"], "tipo": e["type"]} for e in exc.errors()]
        return problema(422, "Los datos enviados no son válidos", errores)

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        return problema(exc.status_code, exc.detail, headers=getattr(exc, "headers", None))
