from app.tests.conftest import hdr


def test_flujo_revision_y_catalogo(client, admin, vendedor, id_vendedor, comprador, categoria):
    r = client.post("/productos", headers=vendedor, json={"nombre": "Puzzle", "precio": "50", "stock": 3,
                                                          "categorias": [categoria["id_categoria"]]})
    pid = r.json()["id_producto"]
    assert r.status_code == 201 and r.json()["estado"] == "BORRADOR"
    assert r.headers["Location"].endswith(f"/api/v1/productos/{pid}")
    assert client.get(f"/productos/{pid}", headers=hdr(comprador)).status_code == 404
    assert client.patch(f"/productos/{pid}", headers=vendedor, json={"estado": "PENDIENTE_REVISION"}).status_code == 200
    # el rechazo exige motivo; el motivo solo se admite con RECHAZADO
    assert client.patch(f"/productos/{pid}", headers=admin, json={"estado": "RECHAZADO"}).status_code == 422
    assert client.patch(f"/productos/{pid}", headers=admin, json={"estado": "ACTIVO", "motivo_rechazo": "x"}).status_code == 422
    client.patch(f"/productos/{pid}", headers=admin, json={"estado": "RECHAZADO", "motivo_rechazo": "Categoría errónea"})
    propios = client.get(f"/productos?id_vendedor={id_vendedor}", headers=vendedor).json()
    assert propios[0]["estado"] == "RECHAZADO" and propios[0]["motivo_rechazo"] == "Categoría errónea"
    assert client.patch(f"/productos/{pid}", headers=vendedor, json={"precio": "60"}).status_code == 200
    assert client.patch(f"/productos/{pid}", headers=vendedor, json={"estado": "PENDIENTE_REVISION"}).status_code == 200
    assert client.patch(f"/productos/{pid}", headers=admin, json={"estado": "ACTIVO"}).status_code == 200
    cat = client.get("/productos?q=puz", headers=hdr(comprador)).json()
    assert len(cat) == 1 and cat[0]["precio"] == 60.0


def test_no_se_mezcla_estado_con_edicion(client, vendedor, producto_activo):
    r = client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"estado": "INACTIVO", "precio": "5"})
    assert r.status_code == 422
    assert client.patch(f"/productos/{producto_activo}", headers=vendedor, json={}).status_code == 422


def test_desactivar_y_reactivar_con_patch(client, vendedor, comprador, producto_activo):
    assert client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"estado": "INACTIVO"}).json()["estado"] == "INACTIVO"
    assert client.get(f"/productos/{producto_activo}", headers=hdr(comprador)).status_code == 404
    assert client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"estado": "ACTIVO"}).json()["estado"] == "ACTIVO"
    assert client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"estado": "ACTIVO"}).status_code == 409
    assert client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"estado": "AGOTADO"}).status_code == 409


def test_recomendacion_no_oculta_productos(client, producto_activo, comprador):
    h = hdr(comprador)  # edad 30; producto 3-10 años
    lista = client.get("/productos", headers=h).json()
    assert [p["id_producto"] for p in lista] == [producto_activo]
    assert lista[0]["compatibilidad"] == 20.0
    assert client.get("/productos?edad=30", headers=h).json() == []
    assert [p["id_producto"] for p in client.get("/usuarios/me/recomendaciones", headers=h).json()] == [producto_activo]


def test_filtros_de_gestion_solo_para_propietario_o_admin(client, admin, vendedor, id_vendedor, comprador, producto_activo):
    assert client.get("/productos?estado=BORRADOR", headers=hdr(comprador)).status_code == 403
    assert client.get("/productos?stock_bajo=true", headers=hdr(comprador)).status_code == 403
    assert client.get(f"/productos?id_vendedor={id_vendedor}&estado=ACTIVO", headers=vendedor).status_code == 200
    assert client.get(f"/productos?id_vendedor={id_vendedor + 1}&estado=ACTIVO", headers=vendedor).status_code == 403
    assert len(client.get("/productos?estado=ACTIVO", headers=admin).json()) == 1


def test_vendedor_no_edita_producto_ajeno(client, admin, producto_activo):
    client.post("/vendedores", headers=admin, json={"nombre": "Otro", "correo": "o@t.com",
                                                    "contrasena": "Secreta123", "nombre_tienda": "O"})
    otro = {"Authorization": "Bearer " + client.post("/sesiones", json={"correo": "o@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.patch(f"/productos/{producto_activo}", headers=otro, json={"precio": "1"}).status_code == 403
    assert client.patch(f"/productos/{producto_activo}", headers=otro, json={"estado": "INACTIVO"}).status_code == 403


def test_stock_cero_agota_y_alerta(client, vendedor, id_vendedor, producto_activo):
    r = client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"stock": 0})
    assert r.json()["estado"] == "AGOTADO"
    bajos = client.get(f"/productos?id_vendedor={id_vendedor}&stock_bajo=true", headers=vendedor).json()
    assert [p["id_producto"] for p in bajos] == [producto_activo]
    r = client.patch(f"/productos/{producto_activo}", headers=vendedor, json={"stock": 4})
    assert r.json()["estado"] == "ACTIVO"
    assert client.get(f"/productos?id_vendedor={id_vendedor}&stock_bajo=true", headers=vendedor).json() == []


def test_categorias(client, admin, comprador, categoria):
    assert [c["nombre"] for c in client.get("/categorias", headers=hdr(comprador)).json()] == ["Juguetes"]
    assert client.get(f"/categorias/{categoria['id_categoria']}", headers=hdr(comprador)).status_code == 200
    assert client.post("/categorias", headers=admin, json={"nombre": "Juguetes"}).status_code == 409
    assert client.post("/categorias", headers=hdr(comprador), json={"nombre": "Otra"}).status_code == 403
