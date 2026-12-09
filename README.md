# E-COMERCE

Sistema de comercio electrónico para compradores, vendedores y un administrador
(proyecto integrador, Universidad Veracruzana, Facultad de Negocios y
Tecnologías, campus Ixtaczoquitlán, grupo 502).

**Integrantes:** Samuel Maciel Villa, Julián Kristof Márquez Morales,
Arturo Carrera Huerta, Ángel Jesús Moreno Corona.

## Estado: fase preliminar (análisis y diseño)

Esta primera versión reúne el punto de partida del proyecto:

| Carpeta | Contenido |
|---|---|
| `docs/` | Especificación del sistema (`especificacion_YaVamosaChambear.pdf`) |
| `design/` | Bocetos en Figma (administrador y comprador), diagrama (`diagrama.drawio`) y prototipo navegable del panel de administración (`prototipo_admin_interactivo.html`, se abre directo en el navegador) |
| `database/` | Esquema relacional de PostgreSQL y datos de ejemplo |

Para cargar la base de datos:

```bash
createdb ecomerce
psql ecomerce -f database/ecomerce_schema.sql
psql ecomerce -f database/ecommerce_seed.sql
```

## Siguientes fases

- [ ] API REST (FastAPI)
- [ ] Interfaz web (React)
- [ ] Integración API + web y seguridad de sesión
- [ ] Evaluación y mejoras de accesibilidad
- [ ] Adaptación de la interfaz según la edad del usuario
- [ ] Entregables por experiencia educativa (`docs/<materia>/`)

Cada entrega a una experiencia educativa se marcará con una etiqueta
`<materia>-v<versión>` (p. ej. `diu-v1.0`).
