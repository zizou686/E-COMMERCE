"""Utilidades HTTP compartidas por todos los routers (paginación y cabecera Location)."""
from fastapi import Query, Request, Response


class Paginacion:
    """Parámetros de paginación uniformes para TODAS las colecciones: ?limit=&offset="""

    def __init__(self, limit: int = Query(50, ge=1, le=200, description="Máximo de elementos a devolver"),
                 offset: int = Query(0, ge=0, description="Elementos a omitir")):
        self.limit = limit
        self.offset = offset

    def rebanar(self, elementos: list) -> list:
        return elementos[self.offset:self.offset + self.limit]


def establecer_location(request: Request, response: Response, nombre_ruta: str, **params) -> None:
    """Añade la cabecera Location apuntando al recurso recién creado (RFC 9110 §15.3.2)."""
    response.headers["Location"] = str(request.url_for(nombre_ruta, **params))
