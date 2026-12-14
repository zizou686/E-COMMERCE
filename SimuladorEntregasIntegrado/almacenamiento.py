"""Persistencia de envíos integrados; no usa los datos ficticios originales."""
import json
from pathlib import Path

ARCHIVO = Path(__file__).parent / 'datos' / 'envios_integrados.json'

def cargar_pedidos():
    try:
        with ARCHIVO.open(encoding='utf-8') as f:
            datos = json.load(f)
    except FileNotFoundError:
        return []
    if not isinstance(datos, list):
        raise ValueError('El archivo de envíos no contiene una lista válida.')
    return datos

def guardar_pedidos(pedidos):
    ARCHIVO.parent.mkdir(parents=True, exist_ok=True)
    temporal = ARCHIVO.with_suffix('.tmp')
    with temporal.open('w', encoding='utf-8') as f:
        json.dump(pedidos, f, ensure_ascii=False, indent=2)
    temporal.replace(ARCHIVO)
