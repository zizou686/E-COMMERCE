from app.services import envio_service
from app.tests.conftest import hdr
from app.utils.excepciones import ErrorIntegracion

WEBHOOK = "/webhooks/envios"


def _listo(client, vendedor, pid):
    client.patch(f"/pedidos/{pid}", headers=vendedor, json={"estado": "EN_PREPARACION"})
    client.patch(f"/pedidos/{pid}", headers=vendedor, json={"estado": "LISTO_PARA_ENVIO"})


def test_envio_y_entrega_por_api(client, comprador, vendedor, pedido_pagado):
    assert client.get(f"/pedidos/{pedido_pagado}/envio", headers=hdr(comprador)).status_code == 404
    _listo(client, vendedor, pedido_pagado)
    r = client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor)
    assert r.status_code == 201, r.text
    assert r.headers["Location"].endswith(f"/api/v1/pedidos/{pedido_pagado}/envio")
    env = r.json()
    assert env["estado"] == "ENVIADO" and env["codigo_postal_origen"] == "94300" and env["fecha_estimada_entrega"]
    assert client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()["estado"] == "ENVIADO"
    assert client.get(f"/pedidos/{pedido_pagado}/envio", headers=hdr(comprador)).json()["id_envio_externo"] == env["id_envio_externo"]
    assert client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor).status_code == 409
    body = {"pedidoId": pedido_pagado, "envioId": env["id_envio_externo"], "estado": "EN_TRANSITO"}
    assert client.post(WEBHOOK, json=body).status_code == 401
    k = {"X-API-Key": "clave-test"}
    assert client.post(WEBHOOK, json=body, headers=k).status_code == 200
    assert client.post(WEBHOOK, json=body, headers=k).json()["duplicado"] is True
    assert client.post(WEBHOOK, json={**body, "envioId": "OTRO"}, headers=k).status_code == 409
    body["estado"] = "ENTREGADO"
    assert client.post(WEBHOOK, json=body, headers=k).json()["estado_pedido"] == "ENTREGADO"
    assert client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()["estado"] == "ENTREGADO"
    assert any(n["tipo"] == "PEDIDO_ENTREGADO" for n in client.get("/usuarios/me/notificaciones", headers=hdr(comprador)).json())


def test_solo_listo_para_envio(client, vendedor, pedido_pagado):
    assert client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor).status_code == 409


def test_fallo_api_mantiene_listo(client, admin, vendedor, pedido_pagado, monkeypatch):
    def falla(payload):
        raise ErrorIntegracion("timeout")
    monkeypatch.setattr(envio_service, "enviar_a_simulador", falla)
    _listo(client, vendedor, pedido_pagado)
    assert client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor).status_code == 502
    assert client.get(f"/pedidos/{pedido_pagado}", headers=vendedor).json()["estado"] == "LISTO_PARA_ENVIO"
    errores = client.get("/incidencias?tipo=ERROR_INTEGRACION&estado=ABIERTA", headers=admin).json()
    assert len(errores) == 1 and errores[0]["id_pedido"] == pedido_pagado


def test_supervision_de_envios_retrasados(client, admin, vendedor, pedido_pagado, db):
    from datetime import timedelta
    from app.config import ahora
    from app.models.envio import Envio
    _listo(client, vendedor, pedido_pagado)
    client.post(f"/pedidos/{pedido_pagado}/envio", headers=vendedor)
    assert client.get("/envios?retrasados=true", headers=admin).json() == []
    e = db.query(Envio).one()
    e.fecha_estimada_entrega = ahora().date() - timedelta(days=2)
    db.commit()
    assert [x["id_pedido"] for x in client.get("/envios?retrasados=true", headers=admin).json()] == [pedido_pagado]
    assert client.get("/envios", headers=vendedor).status_code == 403


def test_calculo_dias_habiles(db):
    from datetime import date
    assert envio_service.calcular_fecha_estimada(db, date(2026, 9, 28), 4) == date(2026, 10, 2)
    assert envio_service.calcular_fecha_estimada(db, date(2026, 9, 25), 1) == date(2026, 9, 28)
