# E-commerce adaptativo — API RESTful (FastAPI + SQLAlchemy)

```bash
pip install -r requirements.txt
cp .env.example .env          # ajustar DATABASE_URL, SECRET_KEY, etc.
uvicorn app.main:app --reload # http://localhost:8000/docs
python -m pytest              # 47 pruebas (usa SQLite temporal)
```

Estructura: `app/routers` (capa HTTP REST) → `app/services` (reglas de negocio) → `app/models` (BD, sin cambios).
Guía de rutas y decisiones: [`docs/MIGRACION_REST.md`](docs/MIGRACION_REST.md).

## Integración con la interfaz web (2026-11-30)
- `.env` se carga automáticamente (`app/__init__.py`). `SECRET_KEY` debe tener ≥ 32 caracteres.
- Sesión por cookie HttpOnly (`POST /sesiones` la crea, `DELETE /sesiones/actual` la borra), con protección CSRF
  (`X-Requested-With`) y límite de intentos de login (429). El header `Authorization: Bearer` sigue funcionando.
- Nuevas variables: `CORS_ORIGENES`, `COOKIE_SEGURA`, `DOCS_HABILITADOS`, `LOGIN_MAX_INTENTOS`, `LOGIN_VENTANA_MINUTOS`.
- Pruebas de seguridad en `app/tests/test_seguridad.py`. Ver `../ecommerce_web/README.md`.
