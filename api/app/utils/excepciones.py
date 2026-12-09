from fastapi import FastAPI
from fastapi.responses import JSONResponse


class AppError(Exception):
    status_code = 400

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


def registrar_handlers(app: FastAPI):
    @app.exception_handler(AppError)
    async def _handler(request, exc: AppError):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})
