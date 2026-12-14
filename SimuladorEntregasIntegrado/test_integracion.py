"""Pruebas aisladas del contrato HTTP; no modifican la base del e-commerce."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import httpx
from fastapi.testclient import TestClient

os.environ['SIMULADOR_API_KEY'] = 'clave-solo-pruebas'
from api_simulador import app
import almacenamiento

HEADERS = {'X-API-Key': 'clave-solo-pruebas'}
ENVIO = {'pedidoId': 101, 'fechaEnvio': '2026-12-13T10:00:00', 'fechaEstimada': '2026-12-18',
         'codigoPostalOrigen': '94300', 'codigoPostalDestino': '95600', 'estado': 'ENVIADO'}

class IntegracionTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.archivo = patch.object(almacenamiento, 'ARCHIVO', Path(self.tmp.name) / 'envios.json')
        self.archivo.start()
        self.client = TestClient(app)
    def tearDown(self):
        self.client.close()
        self.archivo.stop()
        self.tmp.cleanup()
    def registrar(self):
        r = self.client.post('/envios', json=ENVIO, headers=HEADERS)
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()['envioId']
    def test_clave(self):
        self.assertEqual(self.client.post('/envios', json=ENVIO).status_code, 401)
        self.assertEqual(self.client.get('/envios').status_code, 401)
        self.assertEqual(self.client.post('/envios/101/entregar').status_code, 401)
    def test_registro_y_reintento(self):
        primero = self.registrar()
        self.assertEqual(primero, self.registrar())
        lista = self.client.get('/envios', headers=HEADERS).json()
        self.assertEqual(len(lista), 1)
        self.assertEqual(lista[0]['id_envio'], primero)
    def test_validacion(self):
        self.assertEqual(self.client.post('/envios', json={**ENVIO, 'estado':'ENTREGADO'}, headers=HEADERS).status_code, 422)
    def test_entrega_confirmada(self):
        envio = self.registrar()
        with patch('simulador.httpx.post') as post:
            post.return_value = httpx.Response(200, json={'pedido_id': 101, 'estado_pedido':'ENTREGADO', 'estado_envio':'ENTREGADO', 'duplicado':False}, request=httpx.Request('POST','http://localhost'))
            r = self.client.post('/envios/101/entregar', headers=HEADERS)
            self.assertEqual(r.status_code, 200, r.text)
            self.assertEqual(r.json()['estado'], 'ENTREGADO')
            self.assertEqual(post.call_args.kwargs['json'], {'pedidoId':101,'envioId':envio,'estado':'ENTREGADO'})
            self.assertEqual(post.call_args.kwargs['headers'], HEADERS)
            self.client.post('/envios/101/entregar', headers=HEADERS)
            post.assert_called_once()
    def test_rechazo_no_actualiza(self):
        self.registrar()
        with patch('simulador.httpx.post', return_value=httpx.Response(409, request=httpx.Request('POST','http://localhost'))):
            self.assertEqual(self.client.post('/envios/101/entregar', headers=HEADERS).status_code, 502)
        self.assertEqual(self.client.get('/envios', headers=HEADERS).json()[0]['estado'], 'ENVIADO')
    def test_respuesta_inconsistente(self):
        self.registrar()
        with patch('simulador.httpx.post', return_value=httpx.Response(200,json={'pedido_id':101,'estado_pedido':'ENVIADO','estado_envio':'ENVIADO'}, request=httpx.Request('POST','http://localhost'))):
            self.assertEqual(self.client.post('/envios/101/entregar', headers=HEADERS).status_code, 502)
        self.assertEqual(self.client.get('/envios', headers=HEADERS).json()[0]['estado'], 'ENVIADO')
    def test_reintento_tras_timeout(self):
        self.registrar()
        with patch('simulador.httpx.post', side_effect=httpx.ConnectTimeout('timeout')):
            self.assertEqual(self.client.post('/envios/101/entregar', headers=HEADERS).status_code, 502)
        with patch('simulador.httpx.post', return_value=httpx.Response(200,json={'pedido_id':101,'estado_pedido':'ENTREGADO','estado_envio':'ENTREGADO','duplicado':True}, request=httpx.Request('POST','http://localhost'))):
            self.assertEqual(self.client.post('/envios/101/entregar', headers=HEADERS).status_code, 200)
    def test_no_encontrado(self):
        self.assertEqual(self.client.post('/envios/999/entregar', headers=HEADERS).status_code, 404)

if __name__ == '__main__':
    unittest.main()
