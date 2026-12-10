# E-COMERCE

Sistema de comercio electrónico para compradores, vendedores y un administrador
(proyecto integrador, Universidad Veracruzana, Facultad de Negocios y
Tecnologías, campus Ixtaczoquitlán, grupo 502).

**Integrantes:** Samuel Maciel Villa, Julián Kristof Márquez Morales,
Arturo Carrera Huerta, Ángel Jesús Moreno Corona.

## Estado: fase 8 (entregas de DIU y Tecnologías)

Contenido actual del repositorio:

| Carpeta | Contenido |
|---|---|
| `docs/` | Especificación del sistema (`especificacion_YaVamosaChambear.pdf`), [arquitectura y stack](docs/ARQUITECTURA.md), [análisis de seguridad](docs/SEGURIDAD.md) y entregables por experiencia educativa |
| `design/` | Bocetos en Figma (administrador y comprador), diagrama (`diagrama.drawio`) prototipo navegable del panel de administración (`prototipo_admin_interactivo.html`, se abre directo en el navegador) y capturas de la interfaz (`capturas_interfaz/`) |
| `database/` | Esquema relacional de PostgreSQL alineado con la API, datos de ejemplo y scripts de migración (`migraciones/`) para actualizar una base creada con el esquema original |
| `web/` | Interfaz React (Vite) para administrador, vendedor y comprador; consume la API por el proxy `/api`. Detalles en [`web/README.md`](web/README.md) |
| `api/` | API RESTful con FastAPI organizada por recursos (sesiones, usuarios, vendedores, productos, categorías, carrito, compras, pedidos, envíos, incidencias, reportes); sesión por cookie HttpOnly + token CSRF, permisos por rol, límite de intentos de inicio de sesión y pruebas con pytest. Guía de rutas: [`api/docs/MIGRACION_REST.md`](api/docs/MIGRACION_REST.md) |

Para cargar la base de datos:

```bash
createdb ecomerce
psql ecomerce -f database/ecomerce_schema.sql
psql ecomerce -f database/ecommerce_seed.sql
```

Si la base ya existía con el esquema original, basta con aplicar las
migraciones (son idempotentes):

```bash
psql ecomerce -v ON_ERROR_STOP=1 -f database/migraciones/001_alinear_bd_con_api.sql
psql ecomerce -v ON_ERROR_STOP=1 -f database/migraciones/002_normalizar_estados.sql
```

## Ejecutar la API

```bash
cd api
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # llenar DATABASE_URL, SECRET_KEY, ADMIN_CORREO, ADMIN_CONTRASENA
uvicorn app.main:app --reload   # documentación en http://localhost:8000/docs
pytest                          # pruebas
```

## Ejecutar la interfaz web

Con la API corriendo, en otra terminal:

```bash
cd web
npm install
npm run dev    # http://localhost:5173
```

Cuentas de prueba: [`CUENTAS_DEMO.txt`](CUENTAS_DEMO.txt).

## Fases

- [x] Análisis y diseño (fase preliminar)
- [x] API inicial (FastAPI)
- [x] Migración de la API a REST
- [x] Migración y normalización de la base de datos
- [x] Interfaz web (React)
- [x] Integración API + web y seguridad de sesión
- [x] Evaluación y mejoras de accesibilidad
- [x] Adaptación de la interfaz según la edad del usuario
- [ ] Entregables por experiencia educativa (`docs/<materia>/`)
  - [x] Diseño de Interfaces de Usuario → [`docs/diu/`](docs/diu/), etiqueta `diu-v1.0`
  - [x] Tecnologías para el Desarrollo de Software → [`docs/tecnologias/`](docs/tecnologias/), etiqueta `tecnologias-v1.0`

El historial de commits se registra en [`BITACORA.md`](BITACORA.md).
Cada entrega a una experiencia educativa se marcará con una etiqueta
`<materia>-v<versión>` (p. ej. `diu-v1.0`).
