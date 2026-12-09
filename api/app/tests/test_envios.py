from app.services import envio_service
from app.tests.conftest import hdr
from app.utils.excepciones import ErrorIntegracion


def _listo(client, vendedor, pid):
    client.post(f"/pedidos/{pid}/preparar", headers=vendedor)
    client.post(f"/pedidos/{pid}/listo-envio", headers=vendedor)


def test_envio_y_entrega_por_api(client, comprador, vendedor, pedido_pagado):
    _listo(client, vendedor, pedido_pagado)
    r = client.post(f"/envios/pedidos/{pedido_pagado}/marcar-enviado", headers=vendedor)
    assert r.status_code == 200, r.text
    env = r.json()["envio"]
    assert r.json()["estado"] == "ENVIADO" and env["codigo_postal_origen"] == "94300" and env["fecha_estimada_entrega"]
    assert client.post(f"/envios/pedidos/{pedido_pagado}/marcar-enviado", headers=vendedor).status_code == 409
    body = {"pedidoId": pedido_pagado, "envioId": env["id_envio_externo"], "estado": "EN_TRANSITO"}
    assert client.post("/envios/simulador/estado", json=body).status_code == 401
    k = {"X-API-Key": "clave-test"}
    assert client.post("/envios/simulador/estado", json=body, headers=k).status_code == 200
    assert client.post("/envios/simulador/estado", json={**body, "envioId": "OTRO"}, headers=k).status_code == 409
    body["estado"] = "ENTREGADO"
    assert client.post("/envios/simulador/estado", json=body, headers=k).json()["estado_pedido"] == "ENTREGADO"
    assert client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()["estado"] == "ENTREGADO"
    assert any(n["tipo"] == "PEDIDO_ENTREGADO" for n in client.get("/usuarios/me/notificaciones", headers=hdr(comprador)).json())


def test_solo_listo_para_envio(client, vendedor, pedido_pagado):
    assert client.post(f"/envios/pedidos/{pedido_pagado}/marcar-enviado", headers=vendedor).status_code == 409


def test_fallo_api_mantiene_listo(client, vendedor, pedido_pagado, monkeypatch):
    def falla(payload):
        raise ErrorIntegracion("timeout")
    monkeypatch.setattr(envio_service, "enviar_a_simulador", falla)
    _listo(client, vendedor, pedido_pagado)
    assert client.post(f"/envios/pedidos/{pedido_pagado}/marcar-enviado", headers=vendedor).status_code == 502
    assert client.get(f"/pedidos/{pedido_pagado}", headers=vendedor).json()["estado"] == "LISTO_PARA_ENVIO"


def test_calculo_dias_habiles(db):
    from datetime import date
    assert envio_service.calcular_fecha_estimada(db, date(2026, 9, 28), 4) == date(2026, 10, 2)
    assert envio_service.calcular_fecha_estimada(db, date(2026, 9, 25), 1) == date(2026, 9, 28)
