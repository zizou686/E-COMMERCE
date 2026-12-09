# Índice de figuras

Numeración definitiva = la del reporte `../ProyectoFinal_DIU_ECOMERCE.pdf` (generado con `../fuente/construir.mjs`).
Todas las capturas: viewport 1280×800, deviceScaleFactor 2 (PNG de 2560 px de ancho), Chromium 158 con Playwright.
Datos y cuentas: las mismas en todas las versiones (BD `ecomerce`, cuentas demo de `CUENTAS_DEMO.txt`).

**Versiones:**
- **Wireframe:** `interfaces.fig` / `interfaces2.fig` (Figma, 22 y 29 de septiembre de 2026). Solo hay miniatura; falta que el equipo exporte los frames.
- **Prototipo:** `admin-interactivo.html` (HTML/JS con datos simulados), abierto con `file://`.
- **Inicial:** React compilado desde `respaldo_ecommerce_web_antes_accesibilidad_2026-11-30.tar.gz` (bundle `index-D3qnbQl_.js`, el mismo que se evaluó el 30 de noviembre) y servido en `localhost:4174`.
- **Pre-M6:** React con las mejoras M1–M5, pero sin la adaptación automática por edad (bundle `index-BxvfI3M2.js`, respaldo `respaldo_ecommerce_web_antes_adaptacion_edad_2026-12-02.tar.gz`). Es el "antes" de M6.
- **Actual:** React compilado desde `ecommerce_web/` (bundle `index-DnwTr1vo.js`, 2 de diciembre: M1–M6 y el arreglo del registro), servido en `localhost:4173`.

| # | Título | Archivo | Versión | Explicación breve |
|---|---|---|---|---|
| 1 | Mapa de navegación por rol | *(figura HTML dentro de `../fuente/reporte.html`, sección 3.2)* | Actual | Pantallas de los 3 roles y camino desde el inicio de sesión. El `.dot` antiguo queda en `fuentes/`. |
| 2 | Pantallas principales del comprador | `fig_pantallas_comprador.png` | Actual | Catálogo, detalle, mis pedidos y catálogo con alto contraste + letra y botones grandes. |
| 3 | Pantallas principales del vendedor | `fig_pantallas_vendedor.png` | Actual | Panel, productos, pedidos y ventas. |
| 4 | Pantallas principales del administrador | `fig_pantallas_admin.png` | Actual | Inicio, productos, pedidos y vendedores. |
| 5 | Recorrido F1: iniciar sesión | `fig_recorrido_f1.png` | Actual | Formulario → error marcado en los campos → catálogo. |
| 6 | Recorrido F2: buscar y comprar | `fig_recorrido_f2.png` | Actual | Búsqueda «café» → detalle → carrito → confirmar envío y pago. |
| 7 | Recorrido F3: registrar producto | `fig_recorrido_f3.png` | Actual | Lista de productos → formulario con errores por campo. |
| 8 | Evolución del inicio del administrador | `fig_evol_admin_inicio.png` | Wireframe → Prototipo → Actual | La misma pantalla en 3 etapas. La miniatura de Figma está ampliada (borrosa). |
| 9 | Evolución del catálogo | `fig_evol_catalogo.png` | Prototipo → Actual | Datos simulados frente a datos reales del API. |
| 10 | Evolución de la pantalla de pago | `fig_evol_pago.png` | Prototipo → Actual | Se agregó título, direcciones guardadas y 4 métodos de pago, con aviso de pago simulado. Anotada. |
| 11 | M1: errores por campo en «Agregar producto» | `fig_m1_producto_nuevo.png` | Inicial → Actual | Tras «Enviar a revisión»: antes no cambia nada visible; después hay campos marcados, foco en «Nombre» y nota de obligatorios. Anotada. |
| 12 | M1: mensaje al final del formulario | `fig_m1_mensaje_final.png` | Inicial → Actual | Antes, el único mensaje genérico; después, el resumen «Revisa los 5 campos marcados». |
| 13 | M2: búsqueda con foco y anuncio | `fig_m2_busqueda.png` | Inicial → Actual | Foco en el buscador, «1 producto para «café»» y enlace de imagen fuera del orden de tabulación. Anotada. |
| 14 | M3: encabezado y título en Pago | `fig_m3_pago.png` | Inicial → Actual | h1 «Confirmar envío y pago» y título de pestaña propio. Anotada. |
| 15 | M4: Lighthouse del carrito | `fig_m4_lighthouse.png` | Inicial → Actual | Rendimiento 66 → 100 al servir la fuente localmente (informes del 30-nov-2026). |
| 16 | M5: login con error y árbol de accesibilidad | `fig_m5_login.png` | Inicial → Actual | Campos `[invalid]` y botón «Mostrar contraseña» (árbol de accesibilidad de Chromium). |
| 17 | M5: botón «Quitar» del carrito | `fig_m5_carrito.png` | Inicial → Actual | Encabezado «Acciones» y nombre «Quitar Café de olla 500g». |
| 18 | Evolución de la pantalla de accesibilidad | `fig_evol_accesibilidad.png` | Prototipo → Actual | Configuración de edad, letra, botones y contraste. |
| 19 | M6: adaptación automática por edad (configuración inicial) | `fig_m6_bienvenida.png` | Pre-M6 → Actual | Comprador de 68 años: antes solo una etiqueta de perfil y valores estándar; después perfil «Accesible», letra y botones grandes y alto contraste ya aplicados. Anotada. |
| 20 | M6: catálogo del comprador de 68 años | `fig_m6_catalogo.png` | Pre-M6 → Actual | El mismo comprador, sin ajustes manuales: antes interfaz estándar, después la adaptada. |

**Capturas sueltas:** `capturas/{proto,inicial,actual}/`.
**Fuentes de las figuras compuestas:** `fuentes/*.html`. Scripts: `fuentes/capturas.mjs`, `fuentes/axe_cajas.mjs` y `fuentes/componer.mjs`.

## Evidencias de evaluación (`../evidencias/`)

| Archivo | Contenido |
|---|---|
| `axe_resumen_2026-12-02.json`, `axe_inicial/`, `axe_actual/` | axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A y AA + buenas prácticas) en 10 estados por versión. Inicial: 1–2 reglas por estado (excepto Producto, con 0). Actual: 0 en los 10. |
| `lighthouse_2026-11-30/` | Informes HTML/JSON de Lighthouse 13.6 (7 pantallas, antes y después) y capturas de los informes. |
| `teclado_2026-11-30/` | Recorrido con teclado del 30 de noviembre (foco, orden y títulos). |
| `capturas_mediciones.json` | Mediciones del 2 de diciembre: títulos de pestaña, elemento con foco tras buscar o enviar, y árboles de accesibilidad. |
| `m6_adaptacion_edad_2026-12-02.json` | M6: modo aplicado (letra, botones y contraste) antes y después para el comprador de 68 años, vista previa por edad (8, 15, 35 y 68), comprobación de que se respeta la elección manual, regresión con el comprador demo de 28 años y axe (0 violaciones). |
| `contraste_tokens.txt` | Razones de contraste (WCAG 1.4.3) de los colores del CSS en los modos estándar, alto contraste y cálido. Todos los pares ≥ 4.5:1. |
| `cajas_anotaciones.json` | Coordenadas medidas de los elementos que se señalan en las figuras. |
