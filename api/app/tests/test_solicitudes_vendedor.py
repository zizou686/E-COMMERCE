"""Contratos del portal público y autorización administrativa (SQLite temporal)."""
from app.models.usuario import Usuario
from app.models.vendedor import Vendedor
from app.models.notificacion import Notificacion
from app.tests.conftest import PASS, hdr
from app.utils.seguridad import crear_token, verificar_password


def datos(correo="solicitud@t.com"):
    return dict(nombre="Ana", apellidos="Prueba", correo=correo, contrasena=PASS,
                edad=30, nombre_tienda="Tienda de prueba", descripcion="Libros y papelería")


def solicitud(client):
    client.cookies.clear()
    r = client.post("/vendedores/solicitudes", json=datos())
    assert r.status_code == 201, r.text
    assert r.json()["estado"] == "PENDIENTE"
    assert "set-cookie" not in r.headers and "access_token" not in r.json()


def login(client, correo="solicitud@t.com", **extra):
    client.cookies.clear()
    return client.post("/sesiones", json={"correo": correo, "contrasena": PASS, **extra})


def pendiente(client, admin):
    return client.get("/vendedores?estado=PENDIENTE", headers=admin).json()[0]


def test_solicitud_y_aviso_al_administrador(client, admin, db):
    solicitud(client)
    v = pendiente(client, admin)
    assert v["nombre"] == "Ana" and v["edad"] == 30
    assert "contrasena_hash" not in v and "contrasena" not in v
    u = db.get(Usuario, v["id_usuario"])
    assert u.estado == u.vendedor.estado == "PENDIENTE"
    assert u.nombres_roles == ["VENDEDOR"]
    assert u.contrasena_hash != PASS and verificar_password(PASS, u.contrasena_hash)
    assert any(n["tipo"] == "SOLICITUD_VENDEDOR" for n in client.get("/usuarios/me/notificaciones", headers=admin).json())
    assert client.get("/reportes/resumen", headers=admin).json()["vendedores_por_estado"]["PENDIENTE"] == 1


def test_pendiente_no_puede_entrar_por_ningun_acceso(client, admin, db):
    solicitud(client)
    v = pendiente(client, admin)
    for extra in ({}, {"rol": "VENDEDOR"}):
        r = login(client, **extra)
        assert r.status_code == 403 and "pendiente" in r.json()["detail"].lower()
        assert "set-cookie" not in r.headers
    assert client.post("/sesiones/oauth2", data={"username":"solicitud@t.com", "password":PASS}).status_code == 403
    h = {"Authorization": "Bearer " + crear_token(db.get(Usuario, v["id_usuario"]))}
    assert client.get("/usuarios/me", headers=h).status_code == 403
    assert client.post("/productos", headers=h, json={"nombre":"X", "precio":"10"}).status_code == 403


def test_autorizar_y_acceder(client, admin, db):
    solicitud(client)
    v = pendiente(client, admin)
    url = f"/vendedores/{v['id_vendedor']}/solicitud"
    assert client.patch(url, headers=admin, json={"estado":"ACTIVO"}).status_code == 200
    r = login(client, rol="VENDEDOR")
    assert r.status_code == 201, r.text
    h = {"Authorization": "Bearer " + r.json()["access_token"]}
    me = client.get("/usuarios/me", headers=h).json()
    assert me["estado"] == me["vendedor"]["estado"] == "ACTIVO"
    assert any(n["tipo"] == "VENDEDOR_AUTORIZADO" for n in client.get("/usuarios/me/notificaciones", headers=h).json())
    assert client.patch(url, headers=admin, json={"estado":"RECHAZADO"}).status_code == 409
    assert db.query(Notificacion).filter_by(tipo="VENDEDOR_AUTORIZADO").count() == 1


def test_rechazo_y_sin_activacion_accidental(client, admin):
    solicitud(client)
    v = pendiente(client, admin)
    base = f"/vendedores/{v['id_vendedor']}"
    assert client.patch(base+"/solicitud", headers=admin, json={"estado":"RECHAZADO"}).status_code == 200
    assert login(client, rol="VENDEDOR").status_code == 403
    assert client.patch(base, headers=admin, json={"estado":"ACTIVO"}).status_code == 409
    assert client.patch(f"/usuarios/{v['id_usuario']}", headers=admin, json={"estado":"ACTIVO"}).status_code == 409
    assert client.patch(base+"/solicitud", headers=admin, json={"estado":"ACTIVO"}).status_code == 409


def test_solo_admin_resuelve_y_no_se_omite_la_revision(client, admin, comprador, vendedor):
    solicitud(client)
    v = pendiente(client, admin)
    base = f"/vendedores/{v['id_vendedor']}"
    assert client.patch(base+"/solicitud", json={"estado":"ACTIVO"}).status_code == 401
    for h in (hdr(comprador), vendedor):
        assert client.patch(base+"/solicitud", headers=h, json={"estado":"ACTIVO"}).status_code == 403
    assert client.patch(base, headers=admin, json={"estado":"ACTIVO"}).status_code == 409
    assert client.patch(f"/usuarios/{v['id_usuario']}", headers=admin, json={"estado":"ACTIVO"}).status_code == 409
    assert client.patch(base+"/solicitud", headers=admin, json={"estado":"SUSPENDIDO"}).status_code == 422


def test_validacion_y_correo_unico(client, admin, db):
    for cambio in ({"edad":17}, {"nombre":"   "}, {"contrasena":"corta"}, {"estado":"ACTIVO"}, {"roles":["ADMINISTRADOR"]}):
        r = client.post("/vendedores/solicitudes", json={**datos(), **cambio})
        assert r.status_code == 422, r.text
    assert db.query(Vendedor).count() == 0
    solicitud(client)
    assert client.post("/vendedores/solicitudes", json=datos("SOLICITUD@t.com")).status_code == 409
    assert client.post("/vendedores/solicitudes", json=datos("admin@t.com")).status_code == 409
    assert db.query(Vendedor).count() == 1


def test_portal_no_acepta_comprador_ni_admin_y_vendedor_preexistente_funciona(client, admin, comprador, vendedor):
    assert login(client, "admin@t.com", rol="VENDEDOR").status_code == 403
    assert login(client, "c@t.com", rol="VENDEDOR").status_code == 403
    assert login(client, "c@t.com").status_code == 201
    assert login(client, "v@t.com", rol="VENDEDOR").status_code == 201


def test_no_convertir_cuenta_existente_en_solicitud(client, admin, vendedor):
    v = client.get("/vendedores", headers=admin).json()[0]
    assert client.patch(f"/vendedores/{v['id_vendedor']}/solicitud", headers=admin, json={"estado":"RECHAZADO"}).status_code == 409
    assert client.get(f"/vendedores/{v['id_vendedor']}", headers=admin).json()["estado"] == "ACTIVO"
