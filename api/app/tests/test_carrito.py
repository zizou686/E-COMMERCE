from app.tests.conftest import hdr


def test_carrito_y_stock(client, comprador, producto_activo):
    h = hdr(comprador)
    assert client.post("/carrito/items", headers=h, json={"id_producto": producto_activo, "cantidad": 6}).status_code == 409
    r = client.post("/carrito/items", headers=h, json={"id_producto": producto_activo, "cantidad": 2}).json()
    assert r["total"] == 201.0
    r = client.put(f"/carrito/items/{producto_activo}", headers=h, json={"cantidad": 3}).json()
    assert r["items"][0]["subtotal"] == 301.5
    assert client.delete(f"/carrito/items/{producto_activo}", headers=h).json()["items"] == []
    assert client.post("/carrito/checkout", headers=h, json={"id_direccion": comprador["_dir"]}).status_code == 409


def test_vendedor_no_usa_carrito(client, vendedor):
    assert client.get("/carrito", headers=vendedor).status_code == 403
