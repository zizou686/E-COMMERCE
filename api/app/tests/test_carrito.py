from app.tests.conftest import hdr


def test_carrito_y_stock(client, comprador, producto_activo):
    h = hdr(comprador)
    assert client.post("/carrito/items", headers=h, json={"id_producto": producto_activo, "cantidad": 6}).status_code == 409
    r = client.post("/carrito/items", headers=h, json={"id_producto": producto_activo, "cantidad": 2})
    assert r.status_code == 201 and r.json()["total"] == 201.0
    assert r.headers["Location"].endswith(f"/carrito/items/{producto_activo}")
    assert client.get(f"/carrito/items/{producto_activo}", headers=h).json()["cantidad"] == 2
    r = client.put(f"/carrito/items/{producto_activo}", headers=h, json={"cantidad": 3}).json()
    assert r["items"][0]["subtotal"] == 301.5
    borrar = client.delete(f"/carrito/items/{producto_activo}", headers=h)
    assert borrar.status_code == 204 and borrar.content == b""
    assert client.get("/carrito", headers=h).json()["items"] == []
    assert client.get(f"/carrito/items/{producto_activo}", headers=h).status_code == 404
    assert client.delete(f"/carrito/items/{producto_activo}", headers=h).status_code == 404
    assert client.post("/compras", headers=h, json={"id_direccion": comprador["_dir"]}).status_code == 409


def test_vaciar_carrito(client, comprador, producto_activo):
    h = hdr(comprador)
    client.post("/carrito/items", headers=h, json={"id_producto": producto_activo, "cantidad": 1})
    assert client.delete("/carrito", headers=h).status_code == 204
    assert client.get("/carrito", headers=h).json()["items"] == []


def test_vendedor_no_usa_carrito(client, vendedor):
    assert client.get("/carrito", headers=vendedor).status_code == 403
