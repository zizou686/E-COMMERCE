# Arquitectura de E-COMERCE

E-COMERCE es una tienda en línea con tres roles: **comprador**, **vendedor** y
**administrador**. Su rasgo distintivo es que la interfaz se adapta a la edad del
comprador (tamaño de letra, botones y contraste).

## 1. Vista general

El sistema sigue una arquitectura **cliente-servidor en tres niveles**: una
aplicación de una sola página (SPA) en el navegador, una API REST sin estado y
una base de datos relacional.

```mermaid
flowchart LR
    subgraph Navegador
        SPA["Interfaz web<br/>React 19 + React Router<br/>(web/)"]
    end
    subgraph Servidor web
        VITE["Vite<br/>sirve la SPA y reenvía /api"]
    end
    subgraph Servidor de aplicación
        API["API REST<br/>FastAPI + SQLAlchemy<br/>(api/)"]
    end
    DB[("PostgreSQL 18<br/>base ecomerce<br/>(database/)")]
    SIM["Simulador de paquetería<br/>(servicio externo)"]

    SPA -- "HTTPS · JSON · cookie de sesión" --> VITE
    VITE -- "/api/v1/*" --> API
    API -- "SQL parametrizado (ORM)" --> DB
    API -- "POST /envios (httpx)" --> SIM
    SIM -- "webhook POST /api/v1/webhooks/envios<br/>X-API-Key" --> API
```

- El navegador **solo habla con un origen**: Vite (o el servidor web en
  producción) entrega la interfaz y reenvía `/api` a FastAPI. Así la cookie de
  sesión funciona con `SameSite=Strict` y no hace falta abrir CORS a otros sitios.
- La API es **sin estado**: la sesión es un JWT firmado dentro de una cookie
  HttpOnly; cualquier instancia de la API puede atender cualquier petición.
- El simulador de paquetería es opcional (`SIMULADOR_URL`); si no está
  configurado, la API genera un identificador de envío simulado (`SIM-…`) y
  continúa sin llamarlo.

## 2. API REST (`api/`)

### 2.1 Capas

```mermaid
flowchart TB
    R["routers/<br/>capa HTTP: rutas, códigos de estado, dependencias de seguridad"]
    S["schemas/<br/>Pydantic: validación de entrada y forma de la salida"]
    SV["services/<br/>reglas de negocio"]
    M["models/<br/>SQLAlchemy: tablas y relaciones"]
    U["utils/<br/>seguridad, permisos, errores, paginación, límite de intentos"]
    DB[("PostgreSQL")]

    R --> S
    R --> SV
    R --> U
    SV --> M
    SV --> U
    M --> DB
```

| Capa | Responsabilidad | Regla |
|---|---|---|
| `routers/` (14) | Recibir la petición HTTP, aplicar autenticación/rol y devolver el código correcto | No contiene reglas de negocio |
| `schemas/` | Validar lo que entra (tipos, longitudes, rangos) y definir lo que sale | Ningún dato llega a un servicio sin pasar por un esquema |
| `services/` (9) | Reglas de negocio: carrito, compras, pagos, pedidos, envíos, plazos, reportes, perfil por edad | No conoce HTTP; lanza excepciones de dominio |
| `models/` (18) | Mapeo objeto-relacional de las tablas | Solo estructura y relaciones |
| `utils/` | Seguridad (JWT, hash, CSRF), permisos por rol, formato de errores, paginación | Reutilizable por todas las capas |
| `tests/` | Pruebas con pytest sobre SQLite temporal | Cada recurso tiene su archivo de pruebas |

### 2.2 Recursos

Todas las rutas cuelgan de `/api/v1` (versionado por prefijo) y usan sustantivos
en plural; las acciones se expresan con el verbo HTTP y los cambios de estado con
`PATCH`. Hay **68 operaciones** documentadas automáticamente en Swagger
(`/docs`).

| Router | Recurso | Quién lo usa |
|---|---|---|
| `sesiones` | Inicio y cierre de sesión | Todos |
| `usuarios` | Registro, perfil, preferencias, intereses, direcciones; estado de cuentas | Comprador, administrador |
| `vendedores` | Alta, estado y estadísticas de vendedores | Administrador, vendedor |
| `categorias` | Categorías del catálogo | Todos (lectura), administrador |
| `productos` | Catálogo, alta, inventario, aprobación | Comprador, vendedor, administrador |
| `carrito` | Carrito del comprador | Comprador |
| `compras` | Compras y pagos | Comprador |
| `pedidos` | Pedidos por vendedor, cambios de estado, envío | Comprador, vendedor, administrador |
| `envios` | Seguimiento de envíos | Comprador, vendedor, administrador |
| `incidencias` | Incidencias de pedidos y su resolución | Comprador, administrador |
| `logistica` | Rutas y prefijos postales | Administrador |
| `plazos` | Evaluación de plazos de envío vencidos | Administrador / tarea periódica |
| `reportes` | Resumen para el panel de administración | Administrador |
| `webhooks` | Notificaciones del simulador de paquetería | Simulador (clave de API) |

Los errores siguen un formato único `application/problem+json`
(`utils/excepciones.py`) y las colecciones aceptan `?limit=&offset=`
(máximo 200).

### 2.3 Flujo de una petición: agregar al carrito

```mermaid
sequenceDiagram
    actor C as Comprador
    participant W as Interfaz (React)
    participant V as Vite / servidor web
    participant R as routers/carrito.py
    participant P as utils/permisos.py
    participant S as services/carrito_service.py
    participant DB as PostgreSQL

    C->>W: Clic en «Agregar al carrito»
    W->>V: POST /api/v1/carrito/items {id_producto, cantidad}<br/>cookie sesion + X-Requested-With
    V->>R: reenvía la petición
    R->>P: comprador_actual()
    P->>P: lee cookie, exige cabecera CSRF, verifica JWT,<br/>usuario ACTIVO y rol COMPRADOR
    R->>R: valida cuerpo con Pydantic (cantidad 1–999)
    R->>S: agregar(usuario, id_producto, cantidad)
    S->>DB: SELECT producto y verifica existencias (409 si no alcanzan)
    S->>DB: INSERT/UPDATE carrito
    S-->>R: carrito actualizado
    R-->>W: 201 Created + JSON
    W-->>C: Aviso «Producto agregado» (role=status)
```

### 2.4 Tareas en segundo plano

Si `PLAZOS_INTERVALO_SEGUNDOS > 0`, al arrancar la API inicia un ciclo que revisa
los pedidos con fecha límite de envío vencida y genera recordatorios e
incidencias (`pedido_service.procesar_plazos`). También se puede lanzar a mano
con `POST /api/v1/plazos/evaluaciones`.

## 3. Interfaz web (`web/`)

```
web/src/
├── main.jsx            punto de entrada, fuentes locales y estilos
├── App.jsx             rutas y protección por rol (SoloRol)
├── api/                cliente HTTP único (cliente.js) y endpoints por recurso
├── auth/               contexto de sesión (AuthContext)
├── layouts/            ClienteLayout (tienda adaptable) y PanelLayout (vendedor/admin)
├── components/         UI reutilizable: campos, botones, tablas, avisos, tarjetas
├── pages/
│   ├── admin/          Inicio, Pedidos, Productos, Incidencias, Clientes, Vendedores
│   ├── vendedor/       Panel, Productos, Producto nuevo, Inventario, Pedidos, Ventas
│   └── cliente/        Catálogo, Detalle, Carrito, Pago, Mis pedidos, Seguimiento,
│                       Accesibilidad, Intereses, Direcciones
└── utils/              formato de datos y adaptación por edad (adaptacion.js)
```

| Ruta | Rol | Layout |
|---|---|---|
| `/login`, `/registro` | Público | — |
| `/tienda/*` | Comprador | `ClienteLayout` (aplica el perfil por edad) |
| `/vendedor/*` | Vendedor | `PanelLayout` |
| `/admin/*` | Administrador | `PanelLayout` |

- **Un solo cliente HTTP** (`api/cliente.js`) centraliza la cabecera CSRF, el
  tiempo máximo de espera, la codificación de parámetros y la traducción de los
  errores de la API.
- **Adaptación por edad:** la API calcula `perfil_adaptacion` (infantil,
  juvenil, estándar, accesible) y `utils/adaptacion.js` lo traduce a tamaño de
  letra, botones y contraste. Las preferencias que el comprador elige a mano
  tienen prioridad.
- **Accesibilidad:** foco y título al cambiar de pantalla, errores asociados a
  cada campo y avisos anunciados por lector de pantalla (ver
  `docs/diu/evaluacion_accesibilidad/`).

## 4. Base de datos (`database/`)

PostgreSQL con **21 tablas** agrupadas así:

| Grupo | Tablas |
|---|---|
| Usuarios y acceso | `usuarios`, `roles`, `usuarios_roles`, `vendedores`, `direcciones`, `intereses_usuario` |
| Catálogo | `categorias`, `productos`, `productos_categorias` |
| Compra | `carrito`, `compras`, `pagos`, `pedidos`, `detalles_pedido`, `historial_estados_pedido` |
| Logística | `envios`, `rutas_postales`, `prefijos_postales`, `calendario_laboral` |
| Seguimiento | `incidencias_pedido`, `notificaciones` |

- Una **compra** del comprador se divide en un **pedido por vendedor**; cada
  pedido tiene su envío, su historial de estados y, si aplica, incidencias.
- `ecomerce_schema.sql` crea la estructura y `ecommerce_seed.sql` carga datos
  de ejemplo. Los cambios posteriores van en `migraciones/` como scripts
  numerados e idempotentes.
- En las pruebas automáticas se usa SQLite temporal con los mismos modelos.

## 5. Stack tecnológico

Versiones con las que se desarrolló y probó el proyecto.

### Backend

| Tecnología | Versión | Uso |
|---|---|---|
| Python | 3.14 | Lenguaje de la API |
| FastAPI | 0.162 | Framework web, validación y documentación OpenAPI/Swagger |
| Starlette | 1.10 | Base de FastAPI (middleware, cookies, CORS) |
| Uvicorn | 0.54 | Servidor ASGI |
| SQLAlchemy | 2.1 | ORM y consultas parametrizadas |
| psycopg2 | 2.9 | Controlador de PostgreSQL |
| Pydantic + email-validator | 2.14 / 2.3 | Esquemas de entrada y salida |
| PyJWT | 2.15 | Firma y verificación de tokens de sesión |
| httpx | 0.28 | Cliente HTTP hacia el simulador de paquetería y en pruebas |
| python-dotenv | 1.2 | Carga de `.env` |
| pytest | 9.2 | Pruebas automatizadas |

### Frontend

| Tecnología | Versión | Uso |
|---|---|---|
| Node.js / npm | 26 / 12 | Entorno de desarrollo y gestor de paquetes |
| React + React DOM | 19.3 | Biblioteca de interfaz |
| React Router | 7.18 | Rutas y protección por rol |
| Vite | 8.4 | Servidor de desarrollo, proxy `/api` y empaquetado |
| @fontsource/plus-jakarta-sans | 5.3 | Tipografía servida desde el propio sitio |
| oxlint | 1.96 | Análisis estático del código |

### Datos

| Tecnología | Versión | Uso |
|---|---|---|
| PostgreSQL | 18 | Base de datos del sistema |
| SQLite | (incluida en Python) | Base temporal de las pruebas |

### Diseño, evaluación y gestión

| Herramienta | Uso |
|---|---|
| Figma | Bocetos de las interfaces de comprador y administrador (`design/*.fig`) |
| draw.io | Diagramas (`design/diagrama.drawio`) |
| Playwright | Capturas automáticas y recorridos para la evaluación |
| axe-core y Lighthouse | Auditoría de accesibilidad y rendimiento |
| Git y GitHub | Control de versiones, etiquetas por entrega y releases |

## 6. Decisiones de diseño

| Decisión | Alternativa descartada | Motivo |
|---|---|---|
| API REST con FastAPI | Aplicación monolítica con plantillas | Separa interfaz y lógica; documentación Swagger automática; validación con tipos |
| Arquitectura en capas (routers → services → models) | Lógica dentro de las rutas | Reglas de negocio reutilizables y fáciles de probar sin HTTP |
| Sesión en cookie HttpOnly | Token en `localStorage` | Un script inyectado no puede leer la sesión |
| Proxy `/api` en el mismo origen | Llamar a la API en otro puerto con CORS abierto | Permite `SameSite=Strict` y simplifica la seguridad |
| ORM SQLAlchemy | SQL escrito a mano | Consultas parametrizadas por defecto y un solo modelo para PostgreSQL y SQLite |
| Migraciones SQL idempotentes | Recrear la base | Se actualiza la base existente sin perder datos |
| Perfil por edad calculado en la API | Calcularlo solo en el navegador | Una sola regla para interfaz, catálogo y panel del administrador |
| Errores *problem details* (RFC 9457) | Mensajes libres | La interfaz muestra errores por campo de forma uniforme |
| Versionado `/api/v1` | Sin versión | Permite cambios futuros sin romper la interfaz |

Más detalle sobre seguridad en [`SEGURIDAD.md`](SEGURIDAD.md) y sobre las rutas
REST en [`../api/docs/MIGRACION_REST.md`](../api/docs/MIGRACION_REST.md).
