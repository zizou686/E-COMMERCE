"""Límite de intentos fallidos de inicio de sesión (protección contra fuerza bruta).

Se cuenta por IP + correo dentro de una ventana deslizante. Vive en memoria: es suficiente para un único proceso
(uvicorn sin --workers). Si se despliega con varios procesos, mover este contador a Redis o a la BD."""
import threading
import time
from collections import defaultdict, deque

from app import config
from app.utils.excepciones import AppError

_fallos: dict[str, deque] = defaultdict(deque)
_lock = threading.Lock()


class DemasiadosIntentos(AppError):
    status_code = 429


def _clave(ip: str, correo: str) -> str:
    return f"{ip}|{correo.strip().lower()}"


def _purgar(q: deque, ahora: float) -> None:
    ventana = config.LOGIN_VENTANA_MINUTOS * 60
    while q and ahora - q[0] > ventana:
        q.popleft()


def verificar(ip: str, correo: str) -> None:
    with _lock:
        q = _fallos[_clave(ip, correo)]
        _purgar(q, time.monotonic())
        if len(q) >= config.LOGIN_MAX_INTENTOS:
            raise DemasiadosIntentos(
                f"Demasiados intentos fallidos. Espera {config.LOGIN_VENTANA_MINUTOS} minutos e inténtalo de nuevo.")


def registrar_fallo(ip: str, correo: str) -> None:
    with _lock:
        _fallos[_clave(ip, correo)].append(time.monotonic())


def limpiar(ip: str, correo: str) -> None:
    with _lock:
        _fallos.pop(_clave(ip, correo), None)
