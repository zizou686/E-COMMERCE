# E-COMERCE

Sistema de comercio electrónico para compradores, vendedores y un administrador
(proyecto integrador, Universidad Veracruzana, Facultad de Negocios y
Tecnologías, campus Ixtaczoquitlán, grupo 502).

**Integrantes:** Samuel Maciel Villa, Julián Kristof Márquez Morales,
Arturo Carrera Huerta, Ángel Jesús Moreno Corona.

## Estado: fase 3 (base de datos alineada con la API)

Contenido actual del repositorio:

| Carpeta | Contenido |
|---|---|
| `docs/` | Especificación del sistema (`especificacion_YaVamosaChambear.pdf`) |
| `design/` | Bocetos en Figma (administrador y comprador), diagrama (`diagrama.drawio`) y prototipo navegable del panel de administración (`prototipo_admin_interactivo.html`, se abre directo en el navegador) |
| `database/` | Esquema relacional de PostgreSQL alineado con la API, datos de ejemplo y scripts de migración (`migraciones/`) para actualizar una base creada con el esquema original |
| `api/` | API RESTful con FastAPI organizada por recursos (sesiones, usuarios, vendedores, productos, categorías, carrito, compras, pedidos, envíos, incidencias, reportes); autenticación JWT, permisos por rol y 47 pruebas con pytest. Guía de rutas: [`api/docs/MIGRACION_REST.md`](api/docs/MIGRACION_REST.md) |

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
cp .env.example .env   # ajustar DATABASE_URL y SECRET_KEY
uvicorn app.main:app --reload   # documentación en http://localhost:8000/docs
pytest                          # pruebas
```

## Fases

- [x] Análisis y diseño (fase preliminar)
- [x] API inicial (FastAPI)
- [x] Migración de la API a REST
- [x] Migración y normalización de la base de datos
- [ ] Interfaz web (React)
- [ ] Integración API + web y seguridad de sesión
- [ ] Evaluación y mejoras de accesibilidad
- [ ] Adaptación de la interfaz según la edad del usuario
- [ ] Entregables por experiencia educativa (`docs/<materia>/`)

El historial de commits se registra en [`BITACORA.md`](BITACORA.md).
Cada entrega a una experiencia educativa se marcará con una etiqueta
`<materia>-v<versión>` (p. ej. `diu-v1.0`).
