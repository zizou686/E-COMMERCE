"""Servidor local de paquetería. Ejecutar con un solo proceso Uvicorn."""
from datetime import date, datetime
import hmac
from typing import Literal
from fastapi import FastAPI, Depends, Header, HTTPException
from pydantic import BaseModel, Field
from configuracion import CLAVE, verificar_configuracion
from simulador import SimuladorEntregas, ErrorSimulador

verificar_configuracion()
app = FastAPI(title='Simulador de entregas', docs_url=None, redoc_url=None, openapi_url=None)
simulador = SimuladorEntregas()

class EnvioIn(BaseModel):
    pedidoId: int = Field(gt=0)
    fechaEnvio: datetime
    fechaEstimada: date
    codigoPostalOrigen: str = Field(pattern=r'^\d{5}$')
    codigoPostalDestino: str = Field(pattern=r'^\d{5}$')
    estado: Literal['ENVIADO']

def autenticar(x_api_key: str | None = Header(default=None)):
    if not x_api_key or not hmac.compare_digest(x_api_key.encode(), CLAVE.encode()):
        raise HTTPException(401, 'Clave de integración incorrecta.')

@app.get('/health')
def health():
    return {'status': 'ok'}

@app.post('/envios', dependencies=[Depends(autenticar)])
def registrar(envio: EnvioIn):
    try:
        return {'envioId': simulador.registrar(envio.model_dump(mode='json'))}
    except ErrorSimulador as exc:
        raise HTTPException(exc.status, str(exc)) from exc

@app.get('/envios', dependencies=[Depends(autenticar)])
def listar():
    return simulador.listar()

@app.post('/envios/{id_pedido}/entregar', dependencies=[Depends(autenticar)])
def entregar(id_pedido: int):
    try:
        return simulador.simular_entrega(id_pedido)
    except ErrorSimulador as exc:
        raise HTTPException(exc.status, str(exc)) from exc
