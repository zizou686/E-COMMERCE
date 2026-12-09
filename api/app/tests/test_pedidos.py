from app.tests.conftest import hdr


def test_pago_crea_pedido_y_descuenta_stock(client, comprador, vendedor, producto_activo, pedido_pagado):
    p = client.get(f"/pedidos/{pedido_pagado}", headers=hdr(comprador)).json()
    assert p["estado"] == "PENDIENTE_ENTREGA" and p["total"] == 201.0 and p["fecha_limite_envio"]
    assert client.get("/carrito", headers=hdr(comprador)).json()["items"] == []
    assert client.get(f"/productos/{producto_activo}", headers=hdr(comprador)).json()["stock"] == 3
    notifs = client.get("/usuarios/me/notificaciones", headers=vendedor).json()
    assert any(n["tipo"] == "NUEVO_PEDIDO" for n in notifs)
    assert [h["estado_nuevo"] for h in client.get(f"/pedidos/{pedido_pagado}/historial", headers=hdr(comprador)).json()] == ["PENDIENTE_ENTREGA"]


def test_pago_rechazado_no_crea_pedido(client, comprador, producto_activo):
    c = hdr(comprador)
    client.post("/carrito/items", headers=c, json={"id_producto": producto_activo, "cantidad": 1})
    compra = client.post("/carrito/checkout", headers=c, json={"id_direccion": comprador["_dir"]}).json()
    r = client.post(f"/pedidos/compras/{compra['id_compra']}/pagar", headers=c, json={"metodo_pago": "SIMULAR_RECHAZO"})
    assert r.status_code == 402
    assert client.get("/pedidos/mis-pedidos", headers=c).json() == []


def test_flujo_estados_vendedor(client, vendedor, pedido_pagado):
    assert client.post(f"/pedidos/{pedido_pagado}/listo-envio", headers=vendedor).status_code == 409
    assert client.post(f"/pedidos/{pedido_pagado}/preparar", headers=vendedor).json()["estado"] == "EN_PREPARACION"
    assert client.post(f"/pedidos/{pedido_pagado}/listo-envio", headers=vendedor).json()["estado"] == "LISTO_PARA_ENVIO"


def test_aislamiento_entre_usuarios(client, admin, comprador, pedido_pagado):
    client.post("/auth/registro", json={"nombre": "Z", "correo": "z@t.com", "contrasena": "Secreta123", "edad": 20})
    z = {"Authorization": "Bearer " + client.post("/auth/login", json={"correo": "z@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.get(f"/pedidos/{pedido_pagado}", headers=z).status_code == 404
    client.post("/admin/vendedores", headers=admin, json={"nombre": "O", "correo": "o@t.com", "contrasena": "Secreta123", "nombre_tienda": "O"})
    o = {"Authorization": "Bearer " + client.post("/auth/login", json={"correo": "o@t.com", "contrasena": "Secreta123"}).json()["access_token"]}
    assert client.post(f"/pedidos/{pedido_pagado}/preparar", headers=o).status_code == 403
