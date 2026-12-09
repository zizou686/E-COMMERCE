"""Integración segura con la interfaz web: cookie HttpOnly, CSRF, cierre de sesión, límite de intentos, cabeceras."""
import pytest

from app import config
from app.tests.conftest import PASS
from app.utils import limite_login

CSRF = {"X-Requested-With": "XMLHttpRequest"}


@pytest.fixture(autouse=True)
def entorno(monkeypatch):
    monkeypatch.setattr(config, "COOKIE_SEGURA", False)  # el TestClient usa http://
    limite_login._fallos.clear()
    yield
    limite_login._fallos.clear()


def _registrar_y_entrar(client, correo="web@t.com"):
    client.post("/usuarios", json={"nombre": "Web", "correo": correo, "contrasena": PASS, "edad": 30})
    return client.post("/sesiones", json={"correo": correo, "contrasena": PASS})


def test_login_crea_cookie_httponly_strict(client):
    r = _registrar_y_entrar(client)
    assert r.status_code == 201
    cookie = r.headers["set-cookie"].lower()
    assert f"{config.COOKIE_NOMBRE}=" in cookie
    assert "httponly" in cookie and "samesite=strict" in cookie and "path=/api" in cookie


def test_cookie_autentica_lecturas_sin_cabecera_bearer(client):
    _registrar_y_entrar(client)
    assert client.get("/usuarios/me").status_code == 200


def test_escritura_con_cookie_exige_cabecera_csrf(client):
    _registrar_y_entrar(client)
    assert client.patch("/usuarios/me", json={"nombre": "X"}).status_code == 403
    assert client.patch("/usuarios/me", json={"nombre": "X"}, headers=CSRF).status_code == 200


def test_bearer_no_necesita_csrf(client):
    token = _registrar_y_entrar(client).json()["access_token"]
    client.cookies.clear()
    r = client.patch("/usuarios/me", json={"nombre": "Y"}, headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200


def test_cerrar_sesion_borra_cookie(client):
    _registrar_y_entrar(client)
    assert client.delete("/sesiones/actual", headers=CSRF).status_code == 204
    assert client.get("/usuarios/me").status_code == 401


def test_limite_de_intentos_fallidos(client):
    client.post("/usuarios", json={"nombre": "A", "correo": "lim@t.com", "contrasena": PASS, "edad": 30})
    for _ in range(config.LOGIN_MAX_INTENTOS):
        assert client.post("/sesiones", json={"correo": "lim@t.com", "contrasena": "incorrecta"}).status_code == 401
    # Bloqueado aunque ahora la contraseña sea correcta
    assert client.post("/sesiones", json={"correo": "lim@t.com", "contrasena": PASS}).status_code == 429


def test_cabeceras_de_seguridad(client):
    r = client.get("/usuarios/me")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert r.headers["Cache-Control"] == "no-store"


def test_cors_solo_origenes_permitidos(client):
    pre = {"Access-Control-Request-Method": "PATCH", "Access-Control-Request-Headers": "x-requested-with"}
    ok = client.options("/usuarios/me", headers={"Origin": "http://localhost:5173", **pre})
    malo = client.options("/usuarios/me", headers={"Origin": "https://sitio-malicioso.example", **pre})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in malo.headers


def test_clave_debil_se_reemplaza(monkeypatch):
    monkeypatch.setenv("SECRET_KEY", "corta")
    assert len(config._secret_key()) >= 32
    monkeypatch.setenv("SECRET_KEY", "cambiar-en-produccion")
    assert config._secret_key() != "cambiar-en-produccion"
