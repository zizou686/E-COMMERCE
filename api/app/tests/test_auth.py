from app.tests.conftest import PASS


def test_registro_login_y_perfil(client):
    r = client.post("/auth/registro", json={"nombre": "Ana", "correo": "a@t.com", "contrasena": PASS, "edad": 8})
    assert r.status_code == 201
    assert r.json()["perfil_adaptacion"]["perfil"] == "INFANTIL"
    t = client.post("/auth/login", json={"correo": "a@t.com", "contrasena": PASS}).json()["access_token"]
    me = client.get("/usuarios/me", headers={"Authorization": f"Bearer {t}"})
    assert me.status_code == 200 and me.json()["roles"] == ["COMPRADOR"]


def test_correo_duplicado_y_credenciales(client):
    d = {"nombre": "Ana", "correo": "a@t.com", "contrasena": PASS, "edad": 30}
    client.post("/auth/registro", json=d)
    assert client.post("/auth/registro", json=d).status_code == 409
    assert client.post("/auth/login", json={"correo": "a@t.com", "contrasena": "mala-clave"}).status_code == 401


def test_requiere_autenticacion(client):
    assert client.get("/usuarios/me").status_code == 401
    assert client.get("/productos").status_code == 401
