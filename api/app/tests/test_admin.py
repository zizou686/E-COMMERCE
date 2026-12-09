from datetime import timedelta

from app.config import ahora
from app.models.pedido import Pedido
from app.tests.conftest import hdr

INCUMPLIMIENTOS = "/incidencias?tipo=INCUMPLIMIENTO_ENVIO&estado=ABIERTA"


def test_incumplimiento_y_resolucion(client, admin, comprador, vendedor, pedido_pagado, producto_activo, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() - timedelta(hours=3)
    db.commit()
    assert client.post("/plazos/evaluaciones", headers=admin).json()["incumplimientos_registrados"] == 1
    assert client.post("/plazos/evaluaciones", headers=admin).json()["incumplimientos_registrados"] == 0
    inc = client.get(INCUMPLIMIENTOS, headers=admin).json()
    assert len(inc) == 1 and inc[0]["contexto"]["estado_pedido"] == "PENDIENTE_ENTREGA"
    assert client.get(f"/incidencias/{inc[0]['id_incidencia']}", headers=admin).json()["contexto"]["id_pedido"] == pedido_pagado
    assert client.get(f"/pedidos/{pedido_pagado}", headers=vendedor).json()["incumplimiento_envio"] is True
    r = client.patch(f"/incidencias/{inc[0]['id_incidencia']}", headers=admin,
                     json={"estado": "RESUELTA", "accion": "CANCELAR_PEDIDO", "resolucion": "Vendedor sin respuesta"})
    assert r.status_code == 200 and r.json()["estado"] == "RESUELTA"
    assert client.patch(f"/incidencias/{inc[0]['id_incidencia']}", headers=admin,
                        json={"estado": "RESUELTA", "accion": "REGISTRAR", "resolucion": "otra vez"}).status_code == 409
    assert client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()["estado"] == "CANCELADO"
    assert client.get(f"/productos/{producto_activo}", headers=hdr(comprador)).json()["stock"] == 5


def test_prorroga(client, admin, pedido_pagado, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() - timedelta(hours=1)
    db.commit()
    client.post("/plazos/evaluaciones", headers=admin)
    iid = client.get(INCUMPLIMIENTOS, headers=admin).json()[0]["id_incidencia"]
    sin_horas = {"estado": "RESUELTA", "accion": "PRORROGA", "resolucion": "ok"}
    assert client.patch(f"/incidencias/{iid}", headers=admin, json=sin_horas).status_code == 422
    assert client.patch(f"/incidencias/{iid}", headers=admin, json={**sin_horas, "horas_prorroga": 24}).status_code == 200
    assert client.get(INCUMPLIMIENTOS, headers=admin).json() == []


def test_recordatorio_y_reportes(client, admin, vendedor, pedido_pagado, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() + timedelta(hours=2)
    db.commit()
    assert client.post("/plazos/evaluaciones", headers=admin).json()["recordatorios_enviados"] == 1
    assert client.post("/plazos/evaluaciones", headers=admin).json()["recordatorios_enviados"] == 0
    rep = client.get("/reportes/resumen", headers=admin).json()
    assert rep["pedidos_por_estado"] == {"PENDIENTE_ENTREGA": 1}


def test_ruta_postal_define_dias(client, admin, vendedor, pedido_pagado):
    p1 = client.post("/prefijos-postales", headers=admin, json={"prefijo": "943"})
    assert p1.status_code == 201 and p1.headers["Location"].endswith(f"/prefijos-postales/{p1.json()['id_prefijo']}")
    client.post("/prefijos-postales", headers=admin, json={"prefijo": "060"})
    assert client.post("/prefijos-postales", headers=admin, json={"prefijo": "060"}).status_code == 409
    r = client.post("/rutas-postales", headers=admin, json={"prefijo_origen": "943", "prefijo_destino": "060", "dias_estimados": 5})
    assert r.status_code == 201 and r.headers["Location"].endswith(f"/rutas-postales/{r.json()['id_ruta']}")
    # crear de nuevo la misma ruta es un conflicto; se modifica con PATCH
    assert client.post("/rutas-postales", headers=admin, json={"prefijo_origen": "943", "prefijo_destino": "060", "dias_estimados": 2}).status_code == 409
    m = client.patch(f"/rutas-postales/{r.json()['id_ruta']}", headers=admin, json={"dias_estimados": 2})
    assert m.status_code == 200 and m.json()["dias_estimados"] == 2 and m.json()["activa"] is True
    assert len(client.get("/rutas-postales", headers=admin).json()) == 1
    client.patch(f"/pedidos/{pedido_pagado}", headers=vendedor, json={"estado": "EN_PREPARACION"})
    client.patch(f"/pedidos/{pedido_pagado}", headers=vendedor, json={"estado": "LISTO_PARA_ENVIO"})
    r = client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor)
    assert r.json()["dias_estimados"] == 2


def test_calendario_laboral_put_idempotente(client, admin):
    url = "/calendario-laboral/2026-12-25"
    primero = client.put(url, headers=admin, json={"es_laboral": False, "descripcion": "Navidad"})
    assert primero.status_code == 201 and primero.json()["fecha"] == "2026-12-25"
    segundo = client.put(url, headers=admin, json={"es_laboral": False, "descripcion": "Navidad"})
    assert segundo.status_code == 200 and segundo.json() == primero.json()
    assert client.get(url, headers=admin).json()["descripcion"] == "Navidad"
    assert client.get("/calendario-laboral?desde=2026-12-01", headers=admin).json()[0]["fecha"] == "2026-12-25"
    assert client.get("/calendario-laboral/2026-12-26", headers=admin).status_code == 404
    assert client.put("/calendario-laboral/no-es-fecha", headers=admin, json={"es_laboral": True}).status_code == 422


def test_solo_admin_en_recursos_de_administracion(client, comprador, vendedor):
    for h in (hdr(comprador), vendedor):
        assert client.get("/incidencias", headers=h).status_code == 403
        assert client.get("/reportes/resumen", headers=h).status_code == 403
        assert client.post("/plazos/evaluaciones", headers=h).status_code == 403
        assert client.get("/rutas-postales", headers=h).status_code == 403
        assert client.get("/prefijos-postales", headers=h).status_code == 403
