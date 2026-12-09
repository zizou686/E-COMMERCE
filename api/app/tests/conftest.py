import os
import tempfile

_db = os.path.join(tempfile.gettempdir(), "ecommerce_test.db")
os.environ["DATABASE_URL"] = f"sqlite:///{_db}"
os.environ["SIMULADOR_URL"] = ""
os.environ["SIMULADOR_API_KEY"] = "clave-test"

import pytest
from fastapi.testclient import TestClient

import app.models  # noqa: F401
from app.database import Base, SessionLocal, engine, seed_roles
from app.main import API_PREFIX, app
from app.models.rol import Rol, ADMINISTRADOR
from app.models.usuario import Usuario
from app.utils.seguridad import hash_password

PASS = "Secreta123"


@pytest.fixture(autouse=True)
def bd():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_roles(db)
    yield


@pytest.fixture
def client():
    # Todas las rutas relativas de los tests cuelgan de /api/v1
    return TestClient(app, base_url=f"http://testserver{API_PREFIX}")


@pytest.fixture
def db():
    with SessionLocal() as s:
        yield s


def auth(client, correo, contrasena=PASS):
    r = client.post("/sesiones", json={"correo": correo, "contrasena": contrasena})
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['access_token']}"}


@pytest.fixture
def admin(client, db):
    u = Usuario(nombre="Admin", correo="admin@t.com", contrasena_hash=hash_password(PASS), preferencias_interfaz={})
    u.roles.append(db.query(Rol).filter_by(nombre=ADMINISTRADOR).one())
    db.add(u)
    db.commit()
    return auth(client, "admin@t.com")


@pytest.fixture
def categoria(client, admin):
    return client.post("/categorias", json={"nombre": "Juguetes"}, headers=admin).json()


@pytest.fixture
def vendedor(client, admin):
    r = client.post("/vendedores", headers=admin, json={
        "nombre": "Vera", "correo": "v@t.com", "contrasena": PASS, "nombre_tienda": "Tienda V"})
    assert r.status_code == 201, r.text
    h = auth(client, "v@t.com")
    d = client.post("/usuarios/me/direcciones", headers=h, json={
        "calle": "Reforma", "municipio": "Veracruz", "estado": "Veracruz", "codigo_postal": "94300"})
    assert d.status_code == 201, d.text
    return h


@pytest.fixture
def id_vendedor(client, vendedor):
    return client.get("/usuarios/me", headers=vendedor).json()["vendedor"]["id_vendedor"]


@pytest.fixture
def comprador(client, categoria):
    r = client.post("/usuarios", json={"nombre": "Carlos", "correo": "c@t.com", "contrasena": PASS,
                                       "edad": 30, "intereses": [categoria["id_categoria"]]})
    assert r.status_code == 201, r.text
    h = auth(client, "c@t.com")
    d = client.post("/usuarios/me/direcciones", headers=h, json={
        "calle": "Juárez", "municipio": "CDMX", "estado": "CDMX", "codigo_postal": "06000"})
    h["_dir"] = d.json()["id_direccion"]
    return h


def hdr(h):
    return {k: v for k, v in h.items() if not k.startswith("_")}


@pytest.fixture
def producto_activo(client, admin, vendedor, categoria):
    r = client.post("/productos", headers=vendedor, json={
        "nombre": "Carro", "precio": "100.50", "stock": 5, "categorias": [categoria["id_categoria"]],
        "edad_minima": 3, "edad_maxima": 10})
    assert r.status_code == 201, r.text
    pid = r.json()["id_producto"]
    assert client.patch(f"/productos/{pid}", headers=vendedor, json={"estado": "PENDIENTE_REVISION"}).status_code == 200
    assert client.patch(f"/productos/{pid}", headers=admin, json={"estado": "ACTIVO"}).status_code == 200
    return pid


@pytest.fixture
def pedido_pagado(client, comprador, vendedor, producto_activo):
    c = hdr(comprador)
    assert client.post("/carrito/items", headers=c, json={"id_producto": producto_activo, "cantidad": 2}).status_code == 201
    compra = client.post("/compras", headers=c, json={"id_direccion": comprador["_dir"]})
    assert compra.status_code == 201, compra.text
    pago = client.post(f"/compras/{compra.json()['id_compra']}/pagos", headers=c, json={"metodo_pago": "TARJETA_CREDITO"})
    assert pago.status_code == 201, pago.text
    return pago.json()["pedidos"][0]["id_pedido"]
