from app.tests.conftest import hdr


def test_preferencias_intereses_direcciones(client, comprador, categoria):
    h = hdr(comprador)
    r = client.patch("/usuarios/me/preferencias", headers=h, json={"tamano_texto": "extra"})
    assert r.status_code == 200 and r.json() == {"tamano_texto": "extra"}
    assert client.get("/usuarios/me", headers=h).json()["perfil_adaptacion"]["tamano_texto"] == "extra"
    assert client.put("/usuarios/me/intereses", headers=h, json={"categorias": [9999]}).status_code == 422
    assert client.put("/usuarios/me/intereses", headers=h, json={"categorias": []}).json() == []
    d2 = client.post("/usuarios/me/direcciones", headers=h, json={
        "calle": "X", "municipio": "M", "estado": "E", "codigo_postal": "12345", "es_principal": True})
    assert d2.status_code == 201
    assert d2.headers["Location"].endswith(f"/usuarios/me/direcciones/{d2.json()['id_direccion']}")
    dirs = client.get("/usuarios/me/direcciones", headers=h).json()
    assert [d["es_principal"] for d in dirs] == [False, True]
    borrar = client.delete(f"/usuarios/me/direcciones/{d2.json()['id_direccion']}", headers=h)
    assert borrar.status_code == 204 and borrar.content == b""
    assert client.get(f"/usuarios/me/direcciones/{d2.json()['id_direccion']}", headers=h).status_code == 404
    assert len(client.get("/usuarios/me/direcciones", headers=h).json()) == 1


def test_put_direccion_reemplaza(client, comprador):
    h = hdr(comprador)
    did = comprador["_dir"]
    r = client.put(f"/usuarios/me/direcciones/{did}", headers=h, json={
        "calle": "Nueva", "municipio": "M", "estado": "E", "codigo_postal": "99999"})
    assert r.status_code == 200 and r.json()["calle"] == "Nueva"


def test_codigo_postal_invalido(client, comprador):
    r = client.post("/usuarios/me/direcciones", headers=hdr(comprador), json={
        "calle": "X", "municipio": "M", "estado": "E", "codigo_postal": "12"})
    assert r.status_code == 422
    assert r.headers["content-type"].startswith("application/problem+json")
    assert r.json()["errors"][0]["campo"] == "body.codigo_postal"


def test_comprador_no_accede_a_coleccion_de_usuarios(client, comprador):
    assert client.get("/usuarios", headers=hdr(comprador)).status_code == 403
    assert client.get("/usuarios/1", headers=hdr(comprador)).status_code == 403


def test_admin_gestiona_usuarios(client, admin, comprador):
    lista = client.get("/usuarios?rol=COMPRADOR", headers=admin).json()
    assert len(lista) == 1
    uid = lista[0]["id_usuario"]
    assert client.get(f"/usuarios/{uid}", headers=admin).json()["correo"] == "c@t.com"
    assert client.patch(f"/usuarios/{uid}", headers=admin, json={"estado": "SUSPENDIDO"}).json()["estado"] == "SUSPENDIDO"
    assert client.get("/usuarios/9999", headers=admin).status_code == 404


def test_notificaciones_se_marcan_leidas_con_patch(client, comprador, vendedor, pedido_pagado):
    h = vendedor
    pendientes = client.get("/usuarios/me/notificaciones?leida=false", headers=h).json()
    assert pendientes
    nid = pendientes[0]["id_notificacion"]
    r = client.patch(f"/usuarios/me/notificaciones/{nid}", headers=h, json={"leida": True})
    assert r.status_code == 200 and r.json()["leida"] is True and r.json()["fecha_lectura"]
    assert client.patch(f"/usuarios/me/notificaciones/{nid}", headers=h, json={"leida": False}).status_code == 422
    assert all(n["id_notificacion"] != nid for n in client.get("/usuarios/me/notificaciones?leida=false", headers=h).json())


def test_vendedores_admin_y_estadisticas(client, admin, vendedor, id_vendedor, comprador):
    v = client.get(f"/vendedores/{id_vendedor}", headers=admin)
    assert v.status_code == 200 and v.json()["nombre_tienda"] == "Tienda V"
    assert client.get(f"/vendedores/{id_vendedor}/estadisticas", headers=vendedor).json()["numero_pedidos"] == 0
    assert client.get(f"/vendedores/{id_vendedor}", headers=hdr(comprador)).status_code == 404
    assert client.get("/vendedores", headers=vendedor).status_code == 403
    r = client.patch(f"/vendedores/{id_vendedor}", headers=admin, json={"estado": "SUSPENDIDO"})
    assert r.json()["estado"] == "SUSPENDIDO"
    assert client.post("/productos", headers=vendedor, json={"nombre": "X", "precio": "1"}).status_code == 403
