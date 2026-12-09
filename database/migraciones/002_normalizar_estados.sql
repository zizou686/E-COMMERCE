-- Normaliza los estados que venían del seed original a los nombres que usa el API (app/models).
-- Solo cambia valores de estado; idempotente. Respaldo previo: respaldo_bd_ecomerce_2026-11-30.dump
BEGIN;
UPDATE pedidos SET estado = 'PENDIENTE_ENTREGA' WHERE estado = 'PENDIENTE';
UPDATE pedidos SET estado = 'EN_PREPARACION'    WHERE estado = 'EN PREPARACION';
UPDATE pedidos SET estado = 'LISTO_PARA_ENVIO'  WHERE estado = 'LISTO PARA ENVIO';
UPDATE historial_estados_pedido SET estado_nuevo = replace(replace(replace(estado_nuevo, 'EN PREPARACION', 'EN_PREPARACION'), 'LISTO PARA ENVIO', 'LISTO_PARA_ENVIO'), 'PENDIENTE', 'PENDIENTE_ENTREGA')
 WHERE estado_nuevo IN ('PENDIENTE', 'EN PREPARACION', 'LISTO PARA ENVIO');
UPDATE historial_estados_pedido SET estado_anterior = replace(replace(replace(estado_anterior, 'EN PREPARACION', 'EN_PREPARACION'), 'LISTO PARA ENVIO', 'LISTO_PARA_ENVIO'), 'PENDIENTE', 'PENDIENTE_ENTREGA')
 WHERE estado_anterior IN ('PENDIENTE', 'EN PREPARACION', 'LISTO PARA ENVIO');
UPDATE envios  SET estado = 'EN_TRANSITO' WHERE estado = 'EN TRANSITO';
UPDATE compras SET estado_pago = 'CONFIRMADO' WHERE estado_pago = 'PAGADO';
COMMIT;
