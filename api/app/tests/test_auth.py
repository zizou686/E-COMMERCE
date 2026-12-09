from app.tests.conftest import PASS


def test_registro_login_y_perfil(client):
    r = client.post("/usuarios", json={"nombre": "Ana", "correo": "a@t.com", "contrasena": PASS, "edad": 8})
    assert r.status_code == 201
    assert r.headers["Location"].endswith(f"/api/v1/usuarios/{r.json()['id_usuario']}")
    assert r.json()["perfil_adaptacion"]["perfil"] == "INFANTIL"
    s = client.post("/sesiones", json={"correo": "a@t.com", "contrasena": PASS})
    assert s.status_code == 201 and s.headers["Cache-Control"] == "no-store"
    me = client.get("/usuarios/me", headers={"Authorization": f"Bearer {s.json()['access_token']}"})
    assert me.status_code == 200 and me.json()["roles"] == ["COMPRADOR"]


def test_correo_duplicado_y_credenciales(client):
    d = {"nombre": "Ana", "correo": "a@t.com", "contrasena": PASS, "edad": 30}
    client.post("/usuarios", json=d)
    assert client.post("/usuarios", json=d).status_code == 409
    assert client.post("/sesiones", json={"correo": "a@t.com", "contrasena": "mala-clave"}).status_code == 401


def test_requiere_autenticacion(client):
    r = client.get("/usuarios/me")
    assert r.status_code == 401 and r.headers["WWW-Authenticate"] == "Bearer"
    assert client.get("/productos").status_code == 401


def test_swagger_authorize_oauth2(client):
    client.post("/usuarios", json={"nombre": "Ana", "correo": "a@t.com", "contrasena": PASS, "edad": 30})
    r = client.post("/sesiones/oauth2", data={"username": "a@t.com", "password": PASS})
    assert r.status_code == 201 and r.json()["token_type"] == "bearer"
