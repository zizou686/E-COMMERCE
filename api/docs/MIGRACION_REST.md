# Migración a una API RESTful

La base de datos **no cambió**: `app/models/`, `app/database.py` y `app/config.py` son idénticos al proyecto original
(el DDL generado por SQLAlchemy es el mismo, 21 tablas). Solo cambió la capa HTTP (`routers/`), los esquemas
Pydantic de entrada/salida, el manejo de errores y unos ajustes menores en servicios (paginación y filtros).

Base URL: `/api/v1` · Documentación interactiva: `/docs` · Salud: `/health` (sin versión).

## Convenciones adoptadas

| Tema | Regla |
|---|---|
| URLs | Sustantivos en plural, sin verbos. La acción la expresa el método HTTP. |
| Cambios de estado | `PATCH /recurso/{id}` con `{"estado": ...}` (una sola convención). |
| Colecciones | Una por recurso (`/pedidos`, `/productos`); lo que ve cada rol se resuelve por autorización y filtros, no con rutas por actor ni prefijo `/admin`. |
| Jerarquía | Los hijos cuelgan del padre: `/pedidos/{id}/envio`, `/compras/{id}/pagos`. |
| Creación | `POST` → `201` + cabecera `Location` del nuevo recurso. |
| Borrado | `DELETE` → `204` sin cuerpo (en todos los casos). |
| Reemplazo / parcial | `PUT` solo para reemplazos completos (dirección, intereses, ítem de carrito, día de calendario); `PATCH` para cambios parciales. |
| Paginación | `?limit=` (1-200, def. 50) y `?offset=` en **todas** las colecciones. |
| Errores | Un único formato `application/problem+json` (`type`, `title`, `status`, `detail`, `errors[]` en validación). Reglas de negocio → `422`; conflicto de estado → `409`; pago rechazado → `402`; paquetería caída → `502`. |
| Versionado | Prefijo `/api/v1`. |

## Tabla de equivalencias (antes → ahora)

### Autenticación y usuarios
| Antes | Ahora |
|---|---|
| `POST /auth/registro` | `POST /usuarios` |
| `POST /auth/login` | `POST /sesiones` (201) |
| `POST /auth/token` (oculta) | `POST /sesiones/oauth2` (oculta, usada por Swagger) |
| `PUT /usuarios/me` | `PATCH /usuarios/me` |
| `PUT /usuarios/me/intereses` | `PUT /usuarios/me/intereses` (ahora devuelve la lista de intereses) + `GET` |
| `PUT /usuarios/me/preferencias` (`{"preferencias": {...}}`) | `PATCH /usuarios/me/preferencias` (cuerpo = el propio objeto) + `GET` |
| `POST /usuarios/me/notificaciones/{id}/leer` | `PATCH /usuarios/me/notificaciones/{id}` con `{"leida": true}` |
| `GET /usuarios/me/notificaciones?solo_no_leidas=true` | `GET /usuarios/me/notificaciones?leida=false` |
| `GET /productos/recomendados` | `GET /usuarios/me/recomendaciones` |
| `GET /admin/usuarios` | `GET /usuarios` (admin) |
| — | `GET /usuarios/{id}` (admin) |
| `PATCH /admin/usuarios/{id}/estado` | `PATCH /usuarios/{id}` con `{"estado": ...}` |
| direcciones | igual en `/usuarios/me/direcciones[/{id}]`, más `GET /{id}` |

### Vendedores y catálogo
| Antes | Ahora |
|---|---|
| `GET/POST /admin/vendedores` | `GET/POST /vendedores` |
| `PATCH /admin/vendedores/{id}/estado` | `PATCH /vendedores/{id}` |
| `GET /pedidos/vendedor/estadisticas` | `GET /vendedores/{id}/estadisticas` |
| `GET /productos/categorias` | `GET /categorias` |
| `POST /admin/categorias` | `POST /categorias` |
| `GET /productos/vendedor/mis-productos` | `GET /productos?id_vendedor={mi id}` |
| `GET /productos/vendedor/alertas-inventario` | `GET /productos?id_vendedor={mi id}&stock_bajo=true` |
| `GET /admin/productos?estado=` | `GET /productos?estado=` (admin) |
| `PUT /productos/{id}` | `PATCH /productos/{id}` (edición parcial) |
| `PATCH /productos/{id}/stock` | `PATCH /productos/{id}` con `{"stock": n}` |
| `POST /productos/{id}/enviar-revision` | `PATCH /productos/{id}` con `{"estado": "PENDIENTE_REVISION"}` |
| `POST /productos/{id}/desactivar` | `PATCH /productos/{id}` con `{"estado": "INACTIVO"}` |
| `POST /productos/{id}/reactivar` | `PATCH /productos/{id}` con `{"estado": "ACTIVO"}` (vendedor) |
| `POST /admin/productos/{id}/aprobar` | `PATCH /productos/{id}` con `{"estado": "ACTIVO"}` (admin) |
| `POST /admin/productos/{id}/rechazar` | `PATCH /productos/{id}` con `{"estado": "RECHAZADO", "motivo_rechazo": "..."}` |
| `PATCH /admin/productos/{id}/estado` | `PATCH /productos/{id}` con `{"estado": "ACTIVO"\|"INACTIVO"}` (admin) |

### Carrito, compras y pagos
| Antes | Ahora |
|---|---|
| `POST /carrito/items` (200) | `POST /carrito/items` (**201** + Location) |
| `DELETE /carrito/items/{id}` (devolvía el carrito) | `DELETE /carrito/items/{id}` (**204**); el carrito se consulta con `GET /carrito` |
| — | `GET /carrito/items/{id}` |
| `POST /carrito/checkout` | `POST /compras` |
| — | `GET /compras`, `GET /compras/{id}` |
| `POST /pedidos/compras/{id}/pagar` | `POST /compras/{id}/pagos` (**201**) |
| — | `GET /compras/{id}/pagos`, `GET /compras/{id}/pagos/{id_pago}` |

### Pedidos, envíos e incidencias
| Antes | Ahora |
|---|---|
| `GET /pedidos/mis-pedidos` | `GET /pedidos` (comprador) |
| `GET /pedidos/vendedor` | `GET /pedidos` (vendedor) |
| `GET /admin/pedidos?id_vendedor=` | `GET /pedidos?id_vendedor=` (admin) |
| `GET /admin/pedidos/{id}` | `GET /pedidos/{id}` |
| `POST /pedidos/{id}/preparar` | `PATCH /pedidos/{id}` con `{"estado": "EN_PREPARACION"}` |
| `POST /pedidos/{id}/listo-envio` | `PATCH /pedidos/{id}` con `{"estado": "LISTO_PARA_ENVIO"}` |
| `POST /envios/pedidos/{id}/marcar-enviado` (devolvía el pedido) | `POST /pedidos/{id}/envio` (**201**, devuelve el envío) |
| `GET /envios/pedidos/{id}` | `GET /pedidos/{id}/envio` |
| `GET /admin/integracion` | `GET /envios?retrasados=true` + `GET /incidencias?tipo=ERROR_INTEGRACION&estado=ABIERTA` |
| `POST /envios/simulador/estado` | `POST /webhooks/envios` (cabecera `X-API-Key`) |
| `GET /admin/incidencias` | `GET /incidencias` |
| `GET /admin/incumplimientos` | `GET /incidencias?tipo=INCUMPLIMIENTO_ENVIO&estado=ABIERTA` |
| `POST /admin/incidencias/{id}/resolver` | `PATCH /incidencias/{id}` con `{"estado": "RESUELTA", "accion": ..., "resolucion": ...}` |
| `POST /admin/procesar-plazos` | `POST /plazos/evaluaciones` |

### Configuración logística y reportes
| Antes | Ahora |
|---|---|
| `GET/POST /admin/prefijos` | `GET/POST /prefijos-postales` (+ `GET /{id}`) |
| `GET/POST /admin/rutas` (POST hacía *upsert*) | `GET/POST /rutas-postales` (POST crea; si existe → 409) |
| (upsert de ruta) | `PATCH /rutas-postales/{id}` con `dias_estimados` / `activa` |
| `PUT /admin/calendario-laboral` (fecha en el cuerpo) | `PUT /calendario-laboral/{fecha}` (201 si crea, 200 si reemplaza) + `GET` |
| `GET /admin/reportes` | `GET /reportes/resumen` |

## Decisiones que conviene conocer

1. **Revisión de productos sin tabla nueva.** Como la BD no puede cambiar, "aprobar/rechazar" no se modela como un
   recurso `revisiones` persistido, sino como transición de estado del producto vía `PATCH {estado}`.
2. **`POST /plazos/evaluaciones`** es un recurso "controlador" (dispara un proceso). Responde `200` con el resumen porque las
   ejecuciones no se guardan (no hay tabla) y por tanto no hay un recurso que devolver con `Location`.
3. **Pedido `ENVIADO`** se alcanza creando el envío (`POST /pedidos/{id}/envio`), que además registra el envío en la
   paquetería; por PATCH devuelve `409` indicando esa ruta. `ENTREGADO` solo entra por webhook y `CANCELADO` solo por
   resolución de incidencia (para restaurar stock y notificar).
4. **Alcance por rol en `/pedidos` y `/productos`.** Los filtros nunca amplían lo que el rol puede ver; los filtros
   privilegiados (`estado`, `stock_bajo`) devuelven `403` a quien no es admin ni vendedor propietario.
5. **Códigos de error:** el valor por defecto de los errores de negocio pasó de `400` a `422`; conflictos de estado siguen en `409`.

## Cambios que rompen compatibilidad para los clientes

Todas las rutas cambian (prefijo `/api/v1` y nombres). Además: formato de error unificado; `DELETE /carrito/items/{id}`
ya no devuelve cuerpo; `POST` de creación responde `201`; `POST /vendedores` devuelve `VendedorOut`;
`POST /pedidos/{id}/envio` devuelve el envío (no el pedido); preferencias se envían como objeto plano.
