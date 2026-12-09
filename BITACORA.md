# Bitácora de commits

Control de las fases subidas al repositorio. Cada fila corresponde a un commit
de `main`; la columna «Origen» indica de qué versión del proyecto proviene el
contenido.

| # | Fecha | Commit | Fase | Contenido | Origen | Etiqueta |
|---|---|---|---|---|---|---|
| 0 | 2026-12-08 | `3093177` | Preliminar | Especificación, bocetos Figma, diagrama, prototipo admin, esquema y datos de BD | Análisis y diseño (sep–nov 2026) | — |
| 1 | 2026-12-08 | `c4f3fcb` | API inicial | `api/`: FastAPI con modelos, esquemas, servicios, routers, permisos por rol, JWT y pruebas con pytest | Versión del 2026-11-03 | — |
| 2 | 2026-12-08 | `0deef5c` | Migración a REST | `api/` reorganizada por recursos: routers nuevos (sesiones, categorías, compras, incidencias, logística, plazos, reportes, vendedores, webhooks), códigos HTTP y respuestas uniformes (`utils/http.py`), servicio de reportes, prueba de convenciones REST (47 pruebas) y guía `api/docs/MIGRACION_REST.md` | Versión del 2026-11-09 | — |
| 3 | 2026-12-08 | `d93be66` | Base de datos | `database/`: esquema alineado con los modelos de la API (17 columnas nuevas, p. ej. `stock`, `edad_minima`/`edad_maxima`, `preferencias_interfaz`, datos de resolución de incidencias), estados del seed normalizados (`PENDIENTE_ENTREGA`, `EN_PREPARACION`, `CONFIRMADO`…) y scripts de migración idempotentes en `database/migraciones/` | Versión del 2026-11-30 | — |
| 4 | 2026-12-08 | (este commit) | Integración y seguridad | `web/`: interfaz React (Vite) para administrador, vendedor y comprador conectada a la API por proxy `/api`. `api/`: sesión por cookie HttpOnly + token CSRF (sin localStorage), CORS restringido, límite de intentos de inicio de sesión y pruebas de seguridad. `CUENTAS_DEMO.txt` con cuentas de prueba | Versión del 2026-11-30 (integración) | — |

## Fases pendientes

- [ ] Mejoras de accesibilidad
- [ ] Adaptación de la interfaz según la edad del usuario
- [ ] `docs/diu/` → etiqueta `diu-v1.0`
- [ ] `docs/tecnologias/` → etiqueta `tecnologias-v1.0`
