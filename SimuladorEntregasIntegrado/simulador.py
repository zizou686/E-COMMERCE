"""Reglas del simulador y comunicación con la API principal."""
from datetime import datetime
from threading import RLock
from uuid import uuid4
import httpx
from almacenamiento import cargar_pedidos, guardar_pedidos
from configuracion import CLAVE, ECOMMERCE_URL

class ErrorSimulador(Exception):
    def __init__(self, mensaje, status=409):
        super().__init__(mensaje)
        self.status = status

class SimuladorEntregas:
    def __init__(self):
        self._lock = RLock()

    def listar(self):
        with self._lock:
            return cargar_pedidos()

    def registrar(self, datos):
        with self._lock:
            pedidos = cargar_pedidos()
            existente = next((p for p in pedidos if p['id_pedido'] == datos['pedidoId']), None)
            if existente:
                # Un reintento del e-commerce recupera el mismo identificador.
                if existente['estado'] != 'ENVIADO':
                    raise ErrorSimulador('El pedido ya fue entregado. Revisa si la base de pruebas fue reiniciada.')
                if (existente['codigo_postal_origen'], existente['codigo_postal']) != (datos['codigoPostalOrigen'], datos['codigoPostalDestino']):
                    raise ErrorSimulador('El pedido ya tiene un envío con otros códigos postales.')
                return existente['id_envio']
            envio = f"SIM-{datos['pedidoId']}-{uuid4().hex[:12].upper()}"
            pedidos.append({'id_pedido': datos['pedidoId'], 'id_envio': envio,
                'codigo_postal_origen': datos['codigoPostalOrigen'],
                'codigo_postal': datos['codigoPostalDestino'], 'fecha_envio': datos['fechaEnvio'],
                'fecha_estimada': datos['fechaEstimada'], 'estado': 'ENVIADO'})
            guardar_pedidos(pedidos)
            return envio

    def simular_entrega(self, id_pedido):
        with self._lock:
            pedidos = cargar_pedidos()
            pedido = next((p for p in pedidos if p['id_pedido'] == id_pedido), None)
            if pedido is None:
                raise ErrorSimulador('No se encontró el pedido.', 404)
            if pedido['estado'] == 'ENTREGADO':
                return pedido
            if pedido['estado'] != 'ENVIADO':
                raise ErrorSimulador('Solo se pueden entregar pedidos ENVIADOS.')
            try:
                r = httpx.post(f'{ECOMMERCE_URL}/api/v1/webhooks/envios',
                    json={'pedidoId': id_pedido, 'envioId': pedido['id_envio'], 'estado': 'ENTREGADO'},
                    headers={'X-API-Key': CLAVE}, timeout=6.0)
                r.raise_for_status()
                respuesta = r.json()
            except httpx.HTTPStatusError as exc:
                raise ErrorSimulador(f'E-COMMERCE rechazó la entrega (HTTP {exc.response.status_code}). El envío sigue pendiente.', 502) from exc
            except (httpx.RequestError, ValueError) as exc:
                raise ErrorSimulador('No se pudo confirmar la entrega. Comprueba FastAPI y vuelve a intentar.', 502) from exc
            if not isinstance(respuesta, dict) or respuesta.get('pedido_id') != id_pedido or respuesta.get('estado_pedido') != 'ENTREGADO' or respuesta.get('estado_envio') != 'ENTREGADO':
                raise ErrorSimulador('La respuesta no confirma la entrega. El envío sigue pendiente.', 502)
            # Solo guardar después de la confirmación real (incluye un webhook duplicado válido).
            pedido['estado'] = 'ENTREGADO'
            pedido['fecha_entrega_real'] = datetime.now().isoformat(timespec='seconds')
            guardar_pedidos(pedidos)
            return pedido
