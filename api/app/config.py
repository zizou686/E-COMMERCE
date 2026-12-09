import logging
import os
import secrets
from datetime import datetime, timezone

_log = logging.getLogger(__name__)


def _bool(nombre: str, defecto: bool) -> bool:
    return os.getenv(nombre, str(defecto)).strip().lower() in ("1", "true", "si", "sí", "yes")


def _secret_key() -> str:
    """La clave que firma los JWT. Nunca se usa un valor por defecto conocido ni una clave corta:
    si falta o es débil se genera una aleatoria (los tokens dejan de valer al reiniciar) y se avisa."""
    clave = os.getenv("SECRET_KEY", "")
    if len(clave) >= 32 and clave != "cambiar-en-produccion":
        return clave
    _log.warning("SECRET_KEY ausente o débil (< 32 caracteres). Se usa una clave aleatoria temporal. "
                 "Genera una con:  python -c \"import secrets; print(secrets.token_urlsafe(48))\"")
    return secrets.token_urlsafe(48)


SECRET_KEY = _secret_key()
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

# --- Integración con la interfaz web (React) ---
# Orígenes que pueden llamar al API desde un navegador (separados por coma). Nunca "*".
CORS_ORIGENES = [o.strip() for o in os.getenv("CORS_ORIGENES", "http://localhost:5173").split(",") if o.strip()]
# Cookie de sesión HttpOnly: el JavaScript de la página no puede leer el token (protege contra robo por XSS).
COOKIE_NOMBRE = "sesion"
COOKIE_SEGURA = _bool("COOKIE_SEGURA", True)  # Solo HTTPS. En desarrollo local (http) poner false en .env
# Swagger (/docs) y OpenAPI. En producción conviene desactivarlo.
DOCS_HABILITADOS = _bool("DOCS_HABILITADOS", True)
# Límite de intentos de inicio de sesión fallidos por IP + correo.
LOGIN_MAX_INTENTOS = int(os.getenv("LOGIN_MAX_INTENTOS", "5"))
LOGIN_VENTANA_MINUTOS = int(os.getenv("LOGIN_VENTANA_MINUTOS", "15"))


def ahora() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)
