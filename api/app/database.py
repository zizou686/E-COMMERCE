import os
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker, DeclarativeBase

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql+psycopg2://postgres:postgres@localhost:5432/ecommerce")
_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=_args, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def seed_roles(db):
    from app.models.rol import Rol, ROLES
    existentes = {r.nombre for r in db.scalars(select(Rol))}
    for nombre in ROLES:
        if nombre not in existentes:
            db.add(Rol(nombre=nombre))
    db.commit()


def init_db():
    import app.models  # noqa: F401
    from app import config
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_roles(db)
        if config.ADMIN_CORREO and config.ADMIN_CONTRASENA:
            from app.services.auth_service import crear_admin_inicial
            crear_admin_inicial(db, config.ADMIN_CORREO, config.ADMIN_CONTRASENA)
