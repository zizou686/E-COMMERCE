from app.tests.conftest import hdr


def test_flujo_revision_y_catalogo(client, admin, vendedor, comprador, categoria):
    r = client.post("/productos", headers=vendedor, json={"nombre": "Puzzle", "precio": "50", "stock": 3,
                                                          "categorias": [categoria["id_categoria"]]})
    pid = r.json()["id_producto"]
    assert r.json()["estado"] == "BORRADOR"
    assert client.get(f"/productos/{pid}", headers=hdr(comprador)).status_code == 404
    client.post(f"/productos/{pid}/enviar-revision", headers=vendedor)
    assert client.post(f"/admin/productos/{pid}/rechazar", headers=admin, json={}).status_code == 400
    client.post(f"/admin/productos/{pid}/rechazar", headers=admin, json={"motivo": "Categoría errónea"})
    assert client.get("/productos/vendedor/mis-productos", headers=vendedor).json()[0]["estado"] == "RECHAZADO"
    client.put(f"/productos/{pid}", headers=vendedor, json={"precio": "60"})
    client.post(f"/productos/{pid}/enviar-revision", headers=vendedor)
    client.post(f"/admin/productos/{pid}/aprobar", headers=admin)
    cat = client.get("/productos?q=puz", headers=hdr(comprador)).json()
    assert len(cat) == 1 and cat[0]["precio"] == 60.0


def test_recomendacion_no_oculta_productos(client, producto_activo, comprador):
    h = hdr(comprador)  # edad 30; producto 3-10 años
    lista = client.get("/productos", headers=h).json()
    assert [p["id_producto"] for p in lista] == [producto_activo]
    assert lista[0]["compatibilidad"] == 20.0
    assert client.get("/productos?edad=30", headers=h).json() == []


def test_vendedor_no_edita_producto_ajeno(client, admin, producto_activo):
    client.post("/admin/vendedores", headers=admin, json={"nombre": "Otro", "correo": "o@t.com",
                                                          "contrasena": "Secreta123", "nombre_tienda": "O"})
    otro = {"Authorization": "Bearer " + client.post("/auth/login", json={"correo": "o@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.put(f"/productos/{producto_activo}", headers=otro, json={"precio": "1"}).status_code == 403


def test_stock_cero_agota(client, vendedor, producto_activo):
    r = client.patch(f"/productos/{producto_activo}/stock", headers=vendedor, json={"stock": 0})
    assert r.json()["estado"] == "AGOTADO"
    r = client.patch(f"/productos/{producto_activo}/stock", headers=vendedor, json={"stock": 4})
    assert r.json()["estado"] == "ACTIVO"
