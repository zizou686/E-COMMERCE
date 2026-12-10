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
| 4 | 2026-12-08 | `c8eb239` | Integración y seguridad | `web/`: interfaz React (Vite) para administrador, vendedor y comprador conectada a la API por proxy `/api`. `api/`: sesión por cookie HttpOnly + token CSRF (sin localStorage), CORS restringido, límite de intentos de inicio de sesión y pruebas de seguridad. `CUENTAS_DEMO.txt` con cuentas de prueba | Versión del 2026-11-30 (integración) | — |
| 5 | 2026-12-08 | `305485c` | Accesibilidad | `web/`: errores por campo con `aria-invalid`/`aria-describedby`, título de página y foco al cambiar de pantalla (`useCambioDePantalla`), mensajes con `role=alert`/`status`, etiquetas accesibles en botones e imágenes decorativas ocultas, fuente servida localmente (@fontsource) en lugar de Google Fonts y CSP más estricta | Versión del 2026-11-30 (tras la evaluación de accesibilidad) | — |
| 6 | 2026-12-08 | `f778aaf` | Adaptación por edad | `web/`: la interfaz aplica automáticamente el perfil por edad que calcula la API (infantil, juvenil, estándar, accesible) a letra, botones y contraste (`src/utils/adaptacion.js`); lo que el comprador elige a mano tiene prioridad. Vista previa al escribir la edad en Accesibilidad, el registro lleva a esa pantalla de bienvenida y el administrador ve el perfil de cada cliente | Versión del 2026-12-02 | — |
| 7 | 2026-12-08 | `222c32b` | Entrega DIU | `docs/diu/`: reporte final (PDF, .docx y fuente HTML), figuras, evidencias (axe, Lighthouse, teclado, contraste, adaptación por edad) y reporte de evaluación de accesibilidad con capturas antes/después y prueba simulada. `design/capturas_interfaz/` | Versión entregada el 2026-12-03 | `diu-v1.0` |
| 8 | 2026-12-08 | `ed32a7d` | Entrega Tecnologías | `docs/tecnologias/`: mapa conceptual del comercio electrónico, investigación XML/JSON (validación y namespaces) con ejemplos ejecutables, requerimientos funcionales, diagrama de casos de uso e identidad corporativa | Versión entregada el 2026-12-03 | `tecnologias-v1.0` |
| 9 | 2026-12-08 | `8c03be8` | Seguridad | `docs/SEGURIDAD.md`: activos, 18 riesgos clasificados con OWASP Top 10 (probabilidad, impacto y mitigación), protección de datos, autenticación y autorización, validación de entrada, pruebas de seguridad existentes, riesgos residuales y lista de verificación para desplegar | Documento nuevo | — |
| 10 | 2026-12-10 | (este commit) | Arquitectura | `docs/ARQUITECTURA.md`: vista general cliente-servidor, capas de la API, 14 recursos REST, flujo de una petición, estructura de la interfaz y rutas por rol, 21 tablas de la BD, stack con versiones y decisiones de diseño, con diagramas Mermaid | Documento nuevo | — |

El 2026-12-08 los mensajes de los commits 0–8 se reescribieron al formato
Conventional Commits (`tipo(alcance): descripción`); cada commit conserva su
mensaje original en la descripción. Los códigos de esta tabla ya son los nuevos.

## Próximas entregas

Nuevas experiencias educativas se agregan en `docs/<materia>/` con la etiqueta
`<materia>-v1.0`; las correcciones a una entrega ya etiquetada suben la versión
(`diu-v1.1`, `diu-v2.0`…).

