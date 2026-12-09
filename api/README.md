# E-commerce adaptativo — API RESTful (FastAPI + SQLAlchemy)

```bash
pip install -r requirements.txt
cp .env.example .env          # ajustar DATABASE_URL, SECRET_KEY, etc.
uvicorn app.main:app --reload # http://localhost:8000/docs
python -m pytest              # 47 pruebas (usa SQLite temporal)
```

Estructura: `app/routers` (capa HTTP REST) → `app/services` (reglas de negocio) → `app/models` (BD, sin cambios).
Guía de rutas y decisiones: [`docs/MIGRACION_REST.md`](docs/MIGRACION_REST.md).
