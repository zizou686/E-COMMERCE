"""Carga las variables de .env antes que cualquier módulo de la app (config.py y database.py las leen al importarse).
Las variables ya definidas en el entorno tienen prioridad sobre .env (override=False)."""
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parent.parent / ".env", override=False)
