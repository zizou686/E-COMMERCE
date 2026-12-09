import os
from datetime import datetime, timezone

SECRET_KEY = os.getenv("SECRET_KEY", "cambiar-en-produccion")
ALGORITHM = "HS256"
TOKEN_MINUTOS = int(os.getenv("TOKEN_MINUTOS", "120"))
SIMULADOR_URL = os.getenv("SIMULADOR_URL", "")
SIMULADOR_API_KEY = os.getenv("SIMULADOR_API_KEY", "clave-simulador")
PLAZO_ENVIO_HORAS = int(os.getenv("PLAZO_ENVIO_HORAS", "48"))
RECORDATORIO_HORAS = int(os.getenv("RECORDATORIO_HORAS", "12"))
DIAS_DEFAULT_ENVIO = int(os.getenv("DIAS_DEFAULT_ENVIO", "5"))
PLAZOS_INTERVALO_SEGUNDOS = int(os.getenv("PLAZOS_INTERVALO_SEGUNDOS", "0"))
ADMIN_CORREO = os.getenv("ADMIN_CORREO")
ADMIN_CONTRASENA = os.getenv("ADMIN_CONTRASENA")


def ahora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)
