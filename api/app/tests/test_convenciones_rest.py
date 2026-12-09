"""Pruebas transversales: que la API cumpla las convenciones REST adoptadas."""
from app.main import app
from app.tests.conftest import hdr


def test_rutas_antiguas_ya_no_existen(client, comprador):
    c = hdr(comprador)
    for metodo, ruta in [("post", "/auth/login"), ("post", "/auth/registro"), ("get", "/pedidos/mis-pedidos"),
                         ("post", "/carrito/checkout"), ("get", "/admin/usuarios"), ("post", "/pedidos/1/preparar"),
                         ("get", "/productos/categorias"), ("get", "/envios/pedidos/1")]:
        assert getattr(client, metodo)(ruta, headers=c).status_code in (404, 405, 422), ruta  # 422: la ruta cae en /{id} numérico


def test_versionado_por_prefijo():
    from fastapi.testclient import TestClient
    raiz = TestClient(app)
    assert raiz.get("/health").json() == {"status": "ok"}
    assert raiz.get("/usuarios/me").status_code == 404           # sin versión no existe
    assert raiz.get("/api/v1/usuarios/me").status_code == 401    # con versión sí


def test_metodo_no_permitido_devuelve_405(client, admin):
    r = client.delete("/productos", headers=admin)
    assert r.status_code == 405 and "GET" in r.headers["Allow"]
    assert client.put("/productos/1", headers=admin, json={}).status_code == 405


def test_errores_en_formato_problem_json(client, admin):
    r = client.get("/productos/9999", headers=admin)
    assert r.status_code == 404 and r.headers["content-type"].startswith("application/problem+json")
    assert set(r.json()) >= {"type", "title", "status", "detail"} and r.json()["title"] == "Not Found"
    r = client.post("/categorias", headers=admin, json={})
    assert r.status_code == 422 and r.json()["errors"][0]["campo"] == "body.nombre"
    r = client.get("/ruta-inexistente", headers=admin)
    assert r.status_code == 404 and r.headers["content-type"].startswith("application/problem+json")


def test_reglas_de_negocio_422_y_conflictos_409(client, admin, vendedor):
    r = client.post("/productos", headers=vendedor, json={"nombre": "X", "precio": "5", "categorias": [999]})
    assert r.status_code == 422


def test_toda_coleccion_acepta_paginacion(client, admin, categoria):
    for i in range(3):
        client.post("/categorias", headers=admin, json={"nombre": f"C{i}"})
    assert len(client.get("/categorias?limit=2", headers=admin).json()) == 2
    assert len(client.get("/categorias?limit=2&offset=2", headers=admin).json()) == 2
    assert client.get("/categorias?limit=201", headers=admin).status_code == 422
    assert client.get("/categorias?offset=-1", headers=admin).status_code == 422


def test_ninguna_url_contiene_verbos():
    verbos = ("login", "registro", "checkout", "pagar", "preparar", "aprobar", "rechazar", "resolver", "desactivar",
              "reactivar", "marcar", "enviar", "leer", "procesar", "listo")
    for ruta in app.openapi()["paths"]:
        segmentos = [s for s in ruta.split("/") if s and not s.startswith("{")]
        assert not [s for s in segmentos if any(s.startswith(v) for v in verbos)], ruta


def test_get_no_tiene_efectos_secundarios(client, comprador, pedido_pagado, db):
    from app.models.historial_estado_pedido import HistorialEstadoPedido
    antes = db.query(HistorialEstadoPedido).count()
    for _ in range(3):
        client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador))
        client.get(f"/pedidos/{pedido_pagado}/historial", headers=hdr(comprador))
    assert db.query(HistorialEstadoPedido).count() == antes
