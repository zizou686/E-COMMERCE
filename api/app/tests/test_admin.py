from datetime import timedelta

from app.config import ahora
from app.models.pedido import Pedido
from app.tests.conftest import hdr


def test_incumplimiento_y_resolucion(client, admin, comprador, vendedor, pedido_pagado, producto_activo, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() - timedelta(hours=3)
    db.commit()
    assert client.post("/admin/procesar-plazos", headers=admin).json()["incumplimientos_registrados"] == 1
    assert client.post("/admin/procesar-plazos", headers=admin).json()["incumplimientos_registrados"] == 0
    inc = client.get("/admin/incumplimientos", headers=admin).json()
    assert len(inc) == 1 and inc[0]["contexto"]["estado_pedido"] == "PENDIENTE_ENTREGA"
    assert client.get(f"/pedidos/{pedido_pagado}", headers=vendedor).json()["incumplimiento_envio"] is True
    r = client.post(f"/admin/incidencias/{inc[0]['id_incidencia']}/resolver", headers=admin,
                    json={"accion": "CANCELAR_PEDIDO", "resolucion": "Vendedor sin respuesta"})
    assert r.status_code == 200 and r.json()["estado"] == "RESUELTA"
    assert client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()["estado"] == "CANCELADO"
    assert client.get(f"/productos/{producto_activo}", headers=hdr(comprador)).json()["stock"] == 5


def test_prorroga(client, admin, pedido_pagado, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() - timedelta(hours=1)
    db.commit()
    client.post("/admin/procesar-plazos", headers=admin)
    iid = client.get("/admin/incumplimientos", headers=admin).json()[0]["id_incidencia"]
    assert client.post(f"/admin/incidencias/{iid}/resolver", headers=admin, json={"accion": "PRORROGA", "resolucion": "ok"}).status_code == 400
    assert client.post(f"/admin/incidencias/{iid}/resolver", headers=admin,
                       json={"accion": "PRORROGA", "resolucion": "ok", "horas_prorroga": 24}).status_code == 200
    assert client.get("/admin/incumplimientos", headers=admin).json() == []


def test_recordatorio_y_reportes(client, admin, vendedor, pedido_pagado, db):
    p = db.get(Pedido, pedido_pagado)
    p.fecha_limite_envio = ahora() + timedelta(hours=2)
    db.commit()
    assert client.post("/admin/procesar-plazos", headers=admin).json()["recordatorios_enviados"] == 1
    assert client.post("/admin/procesar-plazos", headers=admin).json()["recordatorios_enviados"] == 0
    rep = client.get("/admin/reportes", headers=admin).json()
    assert rep["pedidos_por_estado"] == {"PENDIENTE_ENTREGA": 1}


def test_ruta_postal_define_dias(client, admin, vendedor, pedido_pagado):
    client.post("/admin/prefijos", headers=admin, json={"prefijo": "943"})
    client.post("/admin/prefijos", headers=admin, json={"prefijo": "060"})
    assert client.post("/admin/rutas", headers=admin, json={"prefijo_origen": "943", "prefijo_destino": "060", "dias_estimados": 2}).status_code == 201
    client.post(f"/pedidos/{pedido_pagado}/preparar", headers=vendedor)
    client.post(f"/pedidos/{pedido_pagado}/listo-envio", headers=vendedor)
    r = client.post(f"/envios/pedidos/{pedido_pagado}/marcar-enviado", headers=vendedor)
    assert r.json()["envio"]["dias_estimados"] == 2
