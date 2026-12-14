"""Cliente HTTP utilizado por Tkinter; la clave no se expone en un navegador."""
import httpx
from configuracion import CLAVE, SIMULADOR_URL, verificar_configuracion

class ClienteSimulador:
    def __init__(self):
        verificar_configuracion()

    def _peticion(self, metodo, ruta):
        try:
            r = httpx.request(metodo, f'{SIMULADOR_URL}{ruta}', headers={'X-API-Key': CLAVE}, timeout=12.0)
            r.raise_for_status()
            return r.json()
        except httpx.HTTPStatusError as exc:
            try:
                detalle = exc.response.json().get('detail')
            except ValueError:
                detalle = None
            raise ValueError(detalle if isinstance(detalle, str) else f'Error HTTP {exc.response.status_code}.') from exc
        except (httpx.RequestError, ValueError) as exc:
            raise ValueError('No se pudo comunicar con el servidor del simulador. Verifica que esté iniciado.') from exc

    def listar(self):
        return self._peticion('GET', '/envios')

    def simular_entrega(self, id_pedido):
        return self._peticion('POST', f'/envios/{id_pedido}/entregar')
