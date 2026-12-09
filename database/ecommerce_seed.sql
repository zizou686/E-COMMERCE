BEGIN;

INSERT INTO usuarios (id_usuario, nombre, apellidos, correo, contrasena_hash, edad, estado, fecha_creacion, fecha_actualizacion) VALUES
(1, 'Administrador', 'General', 'admin@tienda.test', '$2b$12$demoHashAdministradorNoValidoParaLogin000000000000000000000', 30, 'ACTIVO', '2026-10-01 09:00:00', NULL),
(2, 'Ana', 'Hernandez Lopez', 'ana.hdz@tienda.test', '$2b$12$demoHashAnaNoValidoParaLogin000000000000000000000000000', 24, 'ACTIVO', '2026-10-02 10:15:00', '2026-10-10 12:00:00'),
(3, 'Carlos', 'Ramirez Soto', 'carlos.ramirez@tienda.test', '$2b$12$demoHashCarlosNoValidoParaLogin0000000000000000000000', 32, 'ACTIVO', '2026-10-02 11:00:00', NULL),
(4, 'Luis', 'Martinez Cruz', 'luis.mc@tienda.test', '$2b$12$demoHashLuisNoValidoParaLogin000000000000000000000000', 28, 'ACTIVO', '2026-10-03 08:30:00', NULL),
(5, 'Marta', 'Gomez Perez', 'marta.gomez@tienda.test', '$2b$12$demoHashMartaNoValidoParaLogin00000000000000000000000', 35, 'ACTIVO', '2026-10-03 09:45:00', NULL);

INSERT INTO roles (id_rol, nombre) VALUES
(1, 'ADMINISTRADOR'),
(2, 'COMPRADOR'),
(3, 'VENDEDOR');

INSERT INTO usuarios_roles (id_usuario, id_rol) VALUES
(1, 1),
(2, 2),
(3, 3),
(4, 2),
(5, 3);

INSERT INTO vendedores (id_vendedor, id_usuario, nombre_tienda, descripcion, estado) VALUES
(1, 3, 'Tecnologia Ramirez', 'Accesorios y productos de tecnologia.', 'ACTIVO'),
(2, 5, 'Hogar y Estilo', 'Articulos practicos para el hogar.', 'ACTIVO');

INSERT INTO categorias (id_categoria, nombre, descripcion, estado) VALUES
(1, 'Tecnologia', 'Dispositivos y accesorios tecnologicos.', 'ACTIVO'),
(2, 'Hogar', 'Productos para el hogar.', 'ACTIVO'),
(3, 'Moda', 'Ropa y accesorios personales.', 'ACTIVO'),
(4, 'Deportes', 'Articulos para actividad fisica y recreacion.', 'ACTIVO'),
(5, 'Libros', 'Libros y material de lectura.', 'ACTIVO');

INSERT INTO intereses_usuario (id_usuario, id_categoria, fecha_seleccion) VALUES
(2, 1, '2026-10-02 10:20:00'),
(2, 5, '2026-10-02 10:21:00'),
(4, 2, '2026-10-03 08:40:00'),
(4, 4, '2026-10-03 08:41:00');

INSERT INTO productos (id_producto, id_vendedor, nombre, descripcion, precio, edad_recomendada, estado, fecha_creacion, fecha_actualizacion) VALUES
(1, 1, 'Audifonos Bluetooth', 'Audifonos inalambricos con estuche de carga.', 499.00, 12, 'ACTIVO', '2026-10-04 10:00:00', NULL),
(2, 1, 'Teclado Inalambrico', 'Teclado compacto para computadora.', 650.00, 12, 'ACTIVO', '2026-10-04 10:30:00', NULL),
(3, 2, 'Lampara de Escritorio', 'Lampara LED con intensidad ajustable.', 320.00, 15, 'ACTIVO', '2026-10-04 11:00:00', NULL),
(4, 2, 'Organizador Multiusos', 'Organizador para escritorio y accesorios.', 180.00, 12, 'ACTIVO', '2026-10-04 11:30:00', NULL),
(5, 1, 'Libro de Programacion', 'Introduccion a los fundamentos de programacion.', 450.00, 15, 'ACTIVO', '2026-10-05 12:00:00', NULL);

INSERT INTO productos_categorias (id_producto, id_categoria) VALUES
(1, 1),
(2, 1),
(3, 2),
(4, 2),
(5, 5);

INSERT INTO direcciones (id_direccion, id_usuario, nombre_direccion, calle, numero_exterior, numero_interior, colonia, municipio, estado, codigo_postal, es_principal, estado_direccion) VALUES
(1, 2, 'Casa', 'Avenida Hidalgo', '120', NULL, 'Centro', 'Orizaba', 'Veracruz', '94300', true, 'ACTIVA'),
(2, 3, 'Origen de tienda', 'Calle Norte', '45', NULL, 'Centro', 'Orizaba', 'Veracruz', '94300', true, 'ACTIVA'),
(3, 4, 'Casa', 'Calle Reforma', '208', '2A', 'San Jose', 'Cordoba', 'Veracruz', '94500', true, 'ACTIVA'),
(4, 5, 'Origen de tienda', 'Avenida Principal', '75', NULL, 'Centro', 'Puebla', 'Puebla', '72000', true, 'ACTIVA');

INSERT INTO compras (id_compra, id_usuario, id_direccion, calle_entrega, numero_exterior_entrega, colonia_entrega, municipio_entrega, estado_entrega, codigo_postal_entrega, total, estado_pago, fecha_compra) VALUES
(1, 2, 1, 'Avenida Hidalgo', '120', 'Centro', 'Orizaba', 'Veracruz', '94300', 999.00, 'CONFIRMADO', '2026-10-20 13:15:00'),
(2, 4, 3, 'Calle Reforma', '208', 'San Jose', 'Cordoba', 'Veracruz', '94500', 450.00, 'PENDIENTE', '2026-10-27 16:40:00');

INSERT INTO pedidos (id_pedido, id_compra, id_vendedor, estado, fecha_limite_envio, fecha_creacion, fecha_actualizacion) VALUES
(1, 1, 1, 'ENVIADO', '2026-10-23 23:59:00', '2026-10-20 13:16:00', '2026-10-22 10:00:00'),
(2, 1, 2, 'EN_PREPARACION', '2026-10-24 23:59:00', '2026-10-20 13:16:00', '2026-10-21 15:30:00'),
(3, 2, 1, 'PENDIENTE_ENTREGA', '2026-10-30 23:59:00', '2026-10-27 16:41:00', NULL);

INSERT INTO detalles_pedido (id_detalle, id_pedido, id_producto, nombre_producto_compra, cantidad, precio_unitario) VALUES
(1, 1, 1, 'Audifonos Bluetooth', 1, 499.00),
(2, 2, 3, 'Lampara de Escritorio', 1, 320.00),
(3, 2, 4, 'Organizador Multiusos', 1, 180.00),
(4, 3, 5, 'Libro de Programacion', 1, 450.00);

INSERT INTO pagos (id_pago, id_compra, importe, metodo_pago, estado, referencia_pago, fecha_pago, fecha_registro) VALUES
(1, 1, 999.00, 'TARJETA', 'CONFIRMADO', 'PAGO-DEMO-2026-0001', '2026-10-20 13:17:00', '2026-10-20 13:16:00'),
(2, 2, 450.00, 'TRANSFERENCIA', 'PENDIENTE', 'PAGO-DEMO-2026-0002', NULL, '2026-10-27 16:41:00');

INSERT INTO prefijos_postales (id_prefijo, prefijo, descripcion, activo) VALUES
(1, '943', 'Orizaba, Veracruz', true),
(2, '945', 'Cordoba, Veracruz', true),
(3, '720', 'Puebla, Puebla', true),
(4, '067', 'Ciudad de Mexico', true);

INSERT INTO rutas_postales (id_ruta, id_prefijo_origen, id_prefijo_destino, dias_estimados, activa) VALUES
(1, 1, 2, 2, true),
(2, 1, 4, 3, true),
(3, 3, 1, 2, true),
(4, 2, 1, 2, true),
(5, 1, 1, 1, true);

INSERT INTO envios (id_envio, id_pedido, id_direccion_origen, id_ruta, codigo_postal_origen, codigo_postal_destino, dias_estimados, fecha_envio, fecha_estimada_entrega, fecha_entrega_real, estado) VALUES
(1, 1, 2, 1, '94300', '94300', 2, '2026-10-22 10:00:00', '2026-10-26', NULL, 'EN_TRANSITO');

INSERT INTO historial_estados_pedido (id_historial, id_pedido, id_usuario_responsable, estado_anterior, estado_nuevo, origen_cambio, fecha_cambio) VALUES
(1, 1, 3, NULL, 'PENDIENTE_ENTREGA', 'SISTEMA', '2026-10-20 13:16:00'),
(2, 1, 3, 'PENDIENTE_ENTREGA', 'EN_PREPARACION', 'VENDEDOR', '2026-10-21 09:00:00'),
(3, 1, 3, 'EN_PREPARACION', 'LISTO_PARA_ENVIO', 'VENDEDOR', '2026-10-22 08:30:00'),
(4, 1, 3, 'LISTO_PARA_ENVIO', 'ENVIADO', 'VENDEDOR', '2026-10-22 10:00:00'),
(5, 2, 5, NULL, 'PENDIENTE_ENTREGA', 'SISTEMA', '2026-10-20 13:16:00'),
(6, 2, 5, 'PENDIENTE_ENTREGA', 'EN_PREPARACION', 'VENDEDOR', '2026-10-21 15:30:00'),
(7, 3, NULL, NULL, 'PENDIENTE_ENTREGA', 'SISTEMA', '2026-10-27 16:41:00');

INSERT INTO incidencias_pedido (id_incidencia, id_pedido, tipo, descripcion, estado, fecha_creacion, fecha_resolucion) VALUES
(1, 2, 'DEMORA_PREPARACION', 'El pedido requiere una revision del tiempo de preparacion.', 'ABIERTA', '2026-10-23 09:00:00', NULL);

INSERT INTO notificaciones (id_notificacion, id_usuario, id_compra, id_pedido, tipo, mensaje, fecha_creacion, fecha_lectura, leida) VALUES
(1, 2, 1, 1, 'PEDIDO_ENVIADO', 'Tu pedido 1 ya fue enviado.', '2026-10-22 10:01:00', NULL, false),
(2, 3, 1, 1, 'NUEVA_VENTA', 'Se confirmo el pago de la compra 1. Puedes gestionar tu pedido.', '2026-10-20 13:18:00', '2026-10-20 14:00:00', true),
(3, 5, 1, 2, 'NUEVA_VENTA', 'Se confirmo el pago de la compra 1. Puedes gestionar tu pedido.', '2026-10-20 13:18:00', NULL, false),
(4, 1, NULL, 2, 'INCIDENCIA_PEDIDO', 'El pedido 2 tiene una incidencia pendiente de revision.', '2026-10-23 09:01:00', NULL, false),
(5, 4, 2, 3, 'COMPRA_REGISTRADA', 'Tu compra 2 fue registrada y esta pendiente de confirmacion del pago.', '2026-10-27 16:42:00', NULL, false);

SELECT setval(pg_get_serial_sequence('usuarios', 'id_usuario'), (SELECT MAX(id_usuario) FROM usuarios));
SELECT setval(pg_get_serial_sequence('roles', 'id_rol'), (SELECT MAX(id_rol) FROM roles));
SELECT setval(pg_get_serial_sequence('vendedores', 'id_vendedor'), (SELECT MAX(id_vendedor) FROM vendedores));
SELECT setval(pg_get_serial_sequence('categorias', 'id_categoria'), (SELECT MAX(id_categoria) FROM categorias));
SELECT setval(pg_get_serial_sequence('productos', 'id_producto'), (SELECT MAX(id_producto) FROM productos));
SELECT setval(pg_get_serial_sequence('direcciones', 'id_direccion'), (SELECT MAX(id_direccion) FROM direcciones));
SELECT setval(pg_get_serial_sequence('compras', 'id_compra'), (SELECT MAX(id_compra) FROM compras));
SELECT setval(pg_get_serial_sequence('pedidos', 'id_pedido'), (SELECT MAX(id_pedido) FROM pedidos));
SELECT setval(pg_get_serial_sequence('detalles_pedido', 'id_detalle'), (SELECT MAX(id_detalle) FROM detalles_pedido));
SELECT setval(pg_get_serial_sequence('pagos', 'id_pago'), (SELECT MAX(id_pago) FROM pagos));
SELECT setval(pg_get_serial_sequence('prefijos_postales', 'id_prefijo'), (SELECT MAX(id_prefijo) FROM prefijos_postales));
SELECT setval(pg_get_serial_sequence('rutas_postales', 'id_ruta'), (SELECT MAX(id_ruta) FROM rutas_postales));
SELECT setval(pg_get_serial_sequence('envios', 'id_envio'), (SELECT MAX(id_envio) FROM envios));
SELECT setval(pg_get_serial_sequence('historial_estados_pedido', 'id_historial'), (SELECT MAX(id_historial) FROM historial_estados_pedido));
SELECT setval(pg_get_serial_sequence('incidencias_pedido', 'id_incidencia'), (SELECT MAX(id_incidencia) FROM incidencias_pedido));
SELECT setval(pg_get_serial_sequence('notificaciones', 'id_notificacion'), (SELECT MAX(id_notificacion) FROM notificaciones));

COMMIT;
