"""Configuración local compartida por la API y la interfaz de escritorio."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent
load_dotenv(BASE / '.env')
CLAVE = os.getenv('SIMULADOR_API_KEY', '').strip()
ECOMMERCE_URL = os.getenv('ECOMMERCE_URL', 'http://127.0.0.1:8000').rstrip('/')
SIMULADOR_URL = os.getenv('SIMULADOR_URL', 'http://127.0.0.1:8001').rstrip('/')

def verificar_configuracion():
    if not CLAVE or CLAVE == 'CAMBIAR_POR_LA_MISMA_CLAVE_DEL_ECOMMERCE':
        raise RuntimeError('Configura SIMULADOR_API_KEY en el archivo .env del simulador.')
