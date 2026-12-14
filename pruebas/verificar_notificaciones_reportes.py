"""Tests of the actual route bodies with isolated SQLite fixtures; no live database."""
import unittest
from types import SimpleNamespace as NS
from unittest.mock import Mock
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
import verificar_ultimos_ajustes as base

class Pruebas(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine('sqlite:///:memory:')
        base.Base.metadata.create_all(self.engine)
        self.db = Session(self.engine)
        self.db.add_all([
            base.Compra(id_compra=1,id_usuario=20), base.Compra(id_compra=2,id_usuario=21),
            base.Vendedor(id_vendedor=10,id_usuario=30), base.Vendedor(id_vendedor=11,id_usuario=31),
            base.Pedido(id_pedido=7,id_compra=1,id_vendedor=10),
            base.Pedido(id_pedido=8,id_compra=1,id_vendedor=11),
            base.Pedido(id_pedido=9,id_compra=2,id_vendedor=10),
            base.IncidenciaPedido(id_incidencia=1,id_pedido=7,tipo='REPORTE_COMPRADOR',estado='RESUELTA',descripcion='No llegó el artículo.',resolucion='Se revisó la entrega.'),
            base.IncidenciaPedido(id_incidencia=2,id_pedido=7,tipo='REPORTE_COMPRADOR',estado='ABIERTA',descripcion='Otro problema.'),
            base.IncidenciaPedido(id_incidencia=3,id_pedido=8,tipo='REPORTE_VENDEDOR',estado='RESUELTA',descripcion='Reporte anterior del vendedor.'),
            base.IncidenciaPedido(id_incidencia=4,id_pedido=9,tipo='REPORTE_COMPRADOR',estado='RESUELTA',descripcion='Otro comprador.'),
        ])
        self.db.commit()
        self.buyer=NS(id_usuario=20,nombres_roles=['COMPRADOR'])
        self.seller=NS(id_usuario=30,nombres_roles=['VENDEDOR'])
        svc=NS(listar_visibles=lambda *a:[self.db.get(base.Pedido,i) for i in (7,8,9)])
        self.routes=base.funciones('pedidos.py',{'listar','detalle_reporte_vendedor','crear_reporte'},
            svc=svc,es_admin=lambda u:'ADMINISTRADOR' in u.nombres_roles,vendedor_de=lambda u:None,
            resumen_con_productos=lambda p:{'id_pedido':p.id_pedido},ABIERTA='ABIERTA')
    def tearDown(self):
        self.db.close(); self.engine.dispose()
    def detalle(self,pedido,reporte,vendedor=10):
        return self.routes['detalle_reporte_vendedor'](pedido,reporte,self.seller,NS(id_vendedor=vendedor),self.db)
    def test_vendedor_consulta_reporte_atendido_propio(self):
        self.assertEqual(self.detalle(7,1).resolucion,'Se revisó la entrega.')
    def test_no_puede_consultar_reporte_ajeno(self):
        with self.assertRaises(base.NoEncontrado): self.detalle(7,1,11)
    def test_no_puede_consultar_reporte_pendiente(self):
        with self.assertRaises(base.NoEncontrado): self.detalle(7,2)
    def test_no_puede_mezclar_reporte_y_pedido(self):
        with self.assertRaises(base.NoEncontrado): self.detalle(7,4)
    def test_no_puede_consultar_reporte_historico_de_vendedor_por_esta_ruta(self):
        with self.assertRaises(base.NoEncontrado): self.detalle(8,3,11)
    def test_vendedor_no_puede_enviar_reportes(self):
        with self.assertRaises(base.Prohibido): self.routes['crear_reporte'](7,NS(descripcion='Prueba de reporte'),self.seller,self.db)
    def resumen(self,u):
        return self.routes['listar'](None,None,None,NS(limit=100,offset=0),u,self.db)
    def test_marcador_prioriza_abierto_y_solo_comprador_propio(self):
        self.assertEqual([p['estado_reporte'] for p in self.resumen(self.buyer)],['ABIERTA',None,None])
    def test_marcador_atendido(self):
        self.db.get(base.IncidenciaPedido,2).estado='RESUELTA';self.db.commit()
        self.assertEqual(self.resumen(self.buyer)[0]['estado_reporte'],'RESUELTA')
    def test_marcador_no_se_agrega_a_resumen_de_vendedor(self):
        self.assertTrue(all('estado_reporte' not in p for p in self.resumen(self.seller)))

if __name__=='__main__': unittest.main(verbosity=2)
