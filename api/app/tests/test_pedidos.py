from app.tests.conftest import hdr


def test_pago_crea_pedido_y_descuenta_stock(client, comprador, vendedor, producto_activo, pedido_pagado):
    p = client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()
    assert p["estado"] == "PENDIENTE_ENTREGA" and p["total"] == 201.0 and p["fecha_limite_envio"]
    assert client.get("/carrito", headers=hdr(comprador)).json()["items"] == []
    assert client.get(f"/productos/{producto_activo}", headers=hdr(comprador)).json()["stock"] == 3
    notifs = client.get("/usuarios/me/notificaciones", headers=vendedor).json()
    assert any(n["tipo"] == "NUEVO_PEDIDO" for n in notifs)
    assert [h["estado_nuevo"] for h in client.get(f"/pedidos/{pedido_pagado}/historial", headers=hdr(comprador)).json()] == ["PENDIENTE_ENTREGA"]


def test_compra_y_pago_son_recursos(client, comprador, producto_activo):
    c = hdr(comprador)
    client.post("/carrito/items", headers=c, json={"id_producto": producto_activo, "cantidad": 1})
    compra = client.post("/compras", headers=c, json={"id_direccion": comprador["_dir"]})
    assert compra.status_code == 201 and compra.json()["estado_pago"] == "PENDIENTE"
    cid = compra.json()["id_compra"]
    assert compra.headers["Location"].endswith(f"/compras/{cid}")
    assert client.get(f"/compras/{cid}/pagos", headers=c).json() == []
    pago = client.post(f"/compras/{cid}/pagos", headers=c, json={"metodo_pago": "PAYPAL"})
    assert pago.status_code == 201
    pid = pago.json()["pago"]["id_pago"]
    assert pago.headers["Location"].endswith(f"/compras/{cid}/pagos/{pid}")
    assert client.get(f"/compras/{cid}/pagos/{pid}", headers=c).json()["estado"] == "CONFIRMADO"
    assert client.get(f"/compras/{cid}", headers=c).json()["estado_pago"] == "CONFIRMADO"
    assert [x["id_compra"] for x in client.get("/compras", headers=c).json()] == [cid]
    assert client.post(f"/compras/{cid}/pagos", headers=c, json={"metodo_pago": "PAYPAL"}).status_code == 409
    assert len(client.get(f"/pedidos?id_compra={cid}", headers=c).json()) == 1


def test_pago_rechazado_no_crea_pedido(client, comprador, producto_activo):
    c = hdr(comprador)
    client.post("/carrito/items", headers=c, json={"id_producto": producto_activo, "cantidad": 1})
    compra = client.post("/compras", headers=c, json={"id_direccion": comprador["_dir"]}).json()
    r = client.post(f"/compras/{compra['id_compra']}/pagos", headers=c, json={"metodo_pago": "SIMULAR_RECHAZO"})
    assert r.status_code == 402
    assert client.get("/pedidos", headers=c).json() == []
    assert client.get(f"/compras/{compra['id_compra']}/pagos", headers=c).json()[0]["estado"] == "RECHAZADO"


def test_una_sola_coleccion_de_pedidos_segun_rol(client, admin, comprador, vendedor, id_vendedor, pedido_pagado):
    assert [p["id_pedido"] for p in client.get("/pedidos", headers=hdr(comprador)).json()] == [pedido_pagado]
    assert [p["id_pedido"] for p in client.get("/pedidos", headers=vendedor).json()] == [pedido_pagado]
    assert [p["id_pedido"] for p in client.get("/pedidos", headers=admin).json()] == [pedido_pagado]
    # los filtros solo reducen lo que el rol ya puede ver
    assert client.get(f"/pedidos?id_vendedor={id_vendedor + 99}", headers=admin).json() == []
    assert client.get(f"/pedidos?id_vendedor={id_vendedor + 99}", headers=vendedor).json() == []
    assert client.get("/pedidos?estado=ENVIADO", headers=vendedor).json() == []
    assert client.get("/pedidos?limit=0", headers=admin).status_code == 422


def test_flujo_estados_vendedor_con_patch(client, vendedor, pedido_pagado):
    url = f"/pedidos/{pedido_pagado}"
    assert client.patch(url, headers=vendedor, json={"estado": "LISTO_PARA_ENVIO"}).status_code == 409
    assert client.patch(url, headers=vendedor, json={"estado": "EN_PREPARACION"}).json()["estado"] == "EN_PREPARACION"
    assert client.patch(url, headers=vendedor, json={"estado": "LISTO_PARA_ENVIO"}).json()["estado"] == "LISTO_PARA_ENVIO"
    # ENVIADO / ENTREGADO / CANCELADO no se establecen por PATCH del vendedor
    assert client.patch(url, headers=vendedor, json={"estado": "ENVIADO"}).status_code == 409
    assert client.patch(url, headers=vendedor, json={"estado": "ENTREGADO"}).status_code == 409
    assert client.patch(url, headers=vendedor, json={"estado": "CANCELADO"}).status_code == 409
    assert client.patch(url, headers=vendedor, json={"estado": "INVENTADO"}).status_code == 422


def test_aislamiento_entre_usuarios(client, admin, comprador, pedido_pagado):
    client.post("/usuarios", json={"nombre": "Z", "correo": "z@t.com", "contrasena": "Secreta123", "edad": 20})
    z = {"Authorization": "Bearer " + client.post("/sesiones", json={"correo": "z@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.get(f"/pedidos/{pedido_pagado}", headers=z).status_code == 404
    assert client.get("/pedidos", headers=z).json() == []
    compras = client.get("/compras", headers=hdr(comprador)).json()
    assert client.get(f"/compras/{compras[0]['id_compra']}", headers=z).status_code == 404
    client.post("/vendedores", headers=admin, json={"nombre": "O", "correo": "o@t.com", "contrasena": "Secreta123", "nombre_tienda": "O"})
    o = {"Authorization": "Bearer " + client.post("/sesiones", json={"correo": "o@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.patch(f"/pedidos/{pedido_pagado}", headers=o, json={"estado": "EN_PREPARACION"}).status_code == 403
