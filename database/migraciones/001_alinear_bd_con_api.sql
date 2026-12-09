-- Migración: alinea la BD "ecomerce" (creada con ecomerce_schema.sql) con los modelos del API (app/models).
-- Solo AGREGA columnas; no borra ni renombra nada. Es idempotente (se puede ejecutar más de una vez).
-- Respaldo previo: respaldo_bd_ecomerce_2026-11-30.dump  (restaurar: pg_restore -c -d ecomerce archivo.dump)
-- Ejecutar:  psql -h localhost -U postgres -d ecomerce -v ON_ERROR_STOP=1 -f migracion_bd_para_api_2026-11-30.sql

BEGIN;

-- productos: inventario, rango de edades, etiquetas, imágenes y revisión
ALTER TABLE productos ADD COLUMN IF NOT EXISTS stock            integer      NOT NULL DEFAULT 0;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS stock_minimo     integer      NOT NULL DEFAULT 0;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS edad_minima      integer;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS edad_maxima      integer;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS publico_objetivo varchar(100);
ALTER TABLE productos ADD COLUMN IF NOT EXISTS etiquetas        json         NOT NULL DEFAULT '[]';
ALTER TABLE productos ADD COLUMN IF NOT EXISTS imagenes         json         NOT NULL DEFAULT '[]';
ALTER TABLE productos ADD COLUMN IF NOT EXISTS motivo_rechazo   text;
-- La edad recomendada del diseño anterior pasa a ser la edad mínima (la columna vieja se conserva).
UPDATE productos SET edad_minima = edad_recomendada WHERE edad_minima IS NULL AND edad_recomendada IS NOT NULL;

-- pedidos: fecha del pago (se completa con el pago confirmado de su compra, si existe)
ALTER TABLE pedidos ADD COLUMN IF NOT EXISTS fecha_pago timestamp;
UPDATE pedidos p SET fecha_pago = (SELECT max(pg.fecha_pago) FROM pagos pg WHERE pg.id_compra = p.id_compra AND pg.fecha_pago IS NOT NULL)
 WHERE p.fecha_pago IS NULL;

-- envios: guía de la paquetería y tipo de envío
ALTER TABLE envios ADD COLUMN IF NOT EXISTS id_envio_externo varchar(100);
ALTER TABLE envios ADD COLUMN IF NOT EXISTS tipo_envio       varchar(30) NOT NULL DEFAULT 'ESTANDAR';
CREATE INDEX IF NOT EXISTS ix_envios_id_envio_externo ON envios (id_envio_externo);

-- historial_estados_pedido: comentario del cambio
ALTER TABLE historial_estados_pedido ADD COLUMN IF NOT EXISTS detalle text;

-- incidencias_pedido: cómo y quién la resolvió
ALTER TABLE incidencias_pedido ADD COLUMN IF NOT EXISTS accion_resolucion    varchar(40);
ALTER TABLE incidencias_pedido ADD COLUMN IF NOT EXISTS resolucion           text;
ALTER TABLE incidencias_pedido ADD COLUMN IF NOT EXISTS id_usuario_resolutor integer REFERENCES usuarios (id_usuario);

-- usuarios.preferencias_interfaz existía como varchar; el API la guarda y la lee como JSON (si no, GET /usuarios/me da 500).
DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns
       WHERE table_name = 'usuarios' AND column_name = 'preferencias_interfaz') <> 'json' THEN
    ALTER TABLE usuarios ALTER COLUMN preferencias_interfaz TYPE json
      USING COALESCE(NULLIF(trim(preferencias_interfaz), ''), '{}')::json;
  END IF;
END $$;
UPDATE usuarios SET preferencias_interfaz = '{}' WHERE preferencias_interfaz IS NULL;
ALTER TABLE usuarios ALTER COLUMN preferencias_interfaz SET DEFAULT '{}';
ALTER TABLE usuarios ALTER COLUMN preferencias_interfaz SET NOT NULL;

COMMIT;
