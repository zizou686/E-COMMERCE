from app.tests.conftest import hdr


def test_preferencias_intereses_direcciones(client, comprador, categoria):
    h = hdr(comprador)
    r = client.put("/usuarios/me/preferencias", headers=h, json={"preferencias": {"tamano_texto": "extra"}})
    assert r.json()["perfil_adaptacion"]["tamano_texto"] == "extra"
    assert client.put("/usuarios/me/intereses", headers=h, json={"categorias": [9999]}).status_code == 400
    d2 = client.post("/usuarios/me/direcciones", headers=h, json={
        "calle": "X", "municipio": "M", "estado": "E", "codigo_postal": "12345", "es_principal": True}).json()
    dirs = client.get("/usuarios/me/direcciones", headers=h).json()
    assert [d["es_principal"] for d in dirs] == [False, True]
    assert client.delete(f"/usuarios/me/direcciones/{d2['id_direccion']}", headers=h).status_code == 204
    assert len(client.get("/usuarios/me/direcciones", headers=h).json()) == 1


def test_codigo_postal_invalido(client, comprador):
    r = client.post("/usuarios/me/direcciones", headers=hdr(comprador), json={
        "calle": "X", "municipio": "M", "estado": "E", "codigo_postal": "12"})
    assert r.status_code == 422


def test_comprador_no_accede_admin(client, comprador):
    assert client.get("/admin/usuarios", headers=hdr(comprador)).status_code == 403
