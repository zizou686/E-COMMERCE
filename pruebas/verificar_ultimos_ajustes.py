"""Isolated SQLite tests of the actual new route bodies, not HTTP/integration tests."""
import ast
import unittest
from pathlib import Path
from types import SimpleNamespace as NS
from unittest.mock import Mock
from sqlalchemy import Column, Integer, String, ForeignKey, Table, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Session, relationship
from sqlalchemy.exc import IntegrityError
from fastapi import Response

ROOT=Path(__file__).resolve().parents[1]
class Base(DeclarativeBase): pass
asociacion=Table('productos_categorias',Base.metadata,Column('producto',ForeignKey('productos.id_producto'),primary_key=True),Column('categoria',ForeignKey('categorias.id_categoria'),primary_key=True))
class Categoria(Base):
    __tablename__='categorias'
    id_categoria=Column(Integer,primary_key=True)
class Producto(Base):
    __tablename__='productos'
    id_producto=Column(Integer,primary_key=True)
    id_vendedor=Column(Integer)
    estado=Column(String)
    categorias=relationship(Categoria,secondary=asociacion)
class DetallePedido(Base):
    __tablename__='detalles_pedido'
    id_detalle=Column(Integer,primary_key=True)
    id_producto=Column(Integer,ForeignKey('productos.id_producto'))
class CarritoItem(Base):
    __tablename__='carrito_items'
    id_item=Column(Integer,primary_key=True)
    id_producto=Column(Integer,ForeignKey('productos.id_producto'))
class Compra(Base):
    __tablename__='compras'
    id_compra=Column(Integer,primary_key=True)
    id_usuario=Column(Integer)
class Vendedor(Base):
    __tablename__='vendedores'
    id_vendedor=Column(Integer,primary_key=True)
    id_usuario=Column(Integer)
class Pedido(Base):
    __tablename__='pedidos'
    id_pedido=Column(Integer,primary_key=True)
    id_compra=Column(Integer,ForeignKey('compras.id_compra'))
    id_vendedor=Column(Integer,ForeignKey('vendedores.id_vendedor'))
    compra=relationship(Compra)
    vendedor=relationship(Vendedor)
class IncidenciaPedido(Base):
    __tablename__='incidencias_pedido'
    id_incidencia=Column(Integer,primary_key=True)
    id_pedido=Column(Integer,ForeignKey('pedidos.id_pedido'))
    tipo=Column(String)
    descripcion=Column(String)
    estado=Column(String)
    resolucion=Column(String)
    pedido=relationship(Pedido)
class Conflicto(Exception):pass
class Prohibido(Exception):pass
class NoEncontrado(Exception):pass
class AppError(Exception):pass

def funciones(archivo,nombres,**extras):
    tree=ast.parse((ROOT/'api/app/routers'/archivo).read_text(encoding='utf-8'))
    nodos=[ast.parse('from __future__ import annotations').body[0]]
    for n in tree.body:
        if isinstance(n,ast.FunctionDef) and n.name in nombres:
            n.decorator_list=[];n.args.defaults=[ast.Constant(None) if isinstance(x,ast.Call) else x for x in n.args.defaults];nodos.append(n)
    ns=dict(globals(),**extras)
    exec(compile(ast.fix_missing_locations(ast.Module(body=nodos,type_ignores=[])),archivo,'exec'),ns)
    return ns

class Pruebas(unittest.TestCase):
    def setUp(self):
        self.engine=create_engine('sqlite:///:memory:');Base.metadata.create_all(self.engine);self.db=Session(self.engine)
        c=Categoria(id_categoria=1)
        self.db.add_all([Producto(id_producto=1,id_vendedor=10,estado='PENDIENTE_REVISION',categorias=[c]),Producto(id_producto=2,id_vendedor=10,estado='ACTIVO'),Producto(id_producto=3,id_vendedor=10,estado='BORRADOR'),Producto(id_producto=4,id_vendedor=10,estado='RECHAZADO'),Compra(id_compra=1,id_usuario=20),Vendedor(id_vendedor=10,id_usuario=30),Pedido(id_pedido=7,id_compra=1,id_vendedor=10),IncidenciaPedido(id_incidencia=1,id_pedido=7,tipo='REPORTE_COMPRADOR',descripcion='No llegó la compra.',estado='ABIERTA')]);self.db.flush()
        self.db.add_all([DetallePedido(id_detalle=1,id_producto=3),CarritoItem(id_item=1,id_producto=4)]);self.db.commit()
        self.notif=Mock();self.v=NS(id_vendedor=10)
        self.productos=funciones('productos.py',{'_bloquear','eliminar'},notif=self.notif,BORRADOR='BORRADOR',RECHAZADO='RECHAZADO',PENDIENTE_REVISION='PENDIENTE_REVISION')
        def resolver(db,admin,ident,accion,resolucion,horas):
            i=db.get(IncidenciaPedido,ident);i.estado='RESUELTA';i.resolucion=resolucion;db.commit();return i
        self.servicio=Mock();self.servicio.resolver_incidencia.side_effect=resolver
        self.inc=funciones('incidencias.py',{'resolver'},notif=self.notif,pedido_service=self.servicio,ABIERTA='ABIERTA',_con_contexto=lambda i:i)
    def tearDown(self):self.db.close();self.engine.dispose()
    def eliminar(self,i,v=None):return self.productos['eliminar'](i,v or self.v,self.db)
    def resolver(self,accion='REGISTRAR',texto='Revisamos tu pedido.'):
        return self.inc['resolver'](1,NS(accion=accion,resolucion=texto,horas_prorroga=None),NS(id_usuario=99),self.db)
    def test_elimina_pendiente_y_conserva_categoria(self):
        self.assertEqual(self.eliminar(1).status_code,204);self.assertIsNone(self.db.get(Producto,1));self.assertIsNotNone(self.db.get(Categoria,1));self.notif.notificar_admins.assert_called_once()
    def test_ajeno(self):
        with self.assertRaises(Prohibido):self.eliminar(1,NS(id_vendedor=99))
    def test_activo(self):
        with self.assertRaises(Conflicto):self.eliminar(2)
    def test_referencias_protegidas(self):
        for i in (3,4):
            with self.assertRaises(Conflicto):self.eliminar(i)
    def test_respuesta_comprador_y_aviso_vendedor(self):
        self.assertEqual(self.resolver().resolucion,'Revisamos tu pedido.')
        llamadas=self.notif.notificar.call_args_list
        self.assertEqual(len(llamadas),2)
        self.assertEqual(llamadas[0].args[1:4],(20,'RESPUESTA_REPORTE','Revisamos tu pedido.'))
        self.assertEqual(llamadas[1].args[1:3],(30,'REPORTE_RESUELTO'))
        self.assertIn('Reporte #1',llamadas[1].args[3])
        self.notif.notificar_admins.assert_not_called()
    def test_respuesta_vendedor(self):
        i=self.db.get(IncidenciaPedido,1);i.tipo='REPORTE_VENDEDOR';self.db.commit();self.resolver();self.assertEqual(self.notif.notificar.call_args.args[1],30)
    def test_reporte_no_cancela_pedido(self):
        with self.assertRaises(AppError):self.resolver('CANCELAR_PEDIDO')
        self.servicio.resolver_incidencia.assert_not_called();self.notif.notificar.assert_not_called()
    def test_no_duplicar_resolucion(self):
        self.resolver();self.notif.reset_mock()
        with self.assertRaises(Conflicto):self.resolver()
        self.notif.notificar.assert_not_called()
    def test_respuesta_vacia(self):
        with self.assertRaises(AppError):self.resolver(texto='  ')
        self.notif.notificar.assert_not_called()
    def test_resumen_con_nombres(self):
        ns=funciones('pedidos.py',{'resumen_con_productos'},svc=NS(resumen=lambda p:{'id_pedido':7}))
        p=NS(detalles=[NS(nombre_producto_compra='Café'),NS(nombre_producto_compra='Café'),NS(nombre_producto_compra='Taza')],vendedor=NS(nombre_tienda='Tienda'))
        self.assertEqual(ns['resumen_con_productos'](p),{'id_pedido':7,'nombres_productos':['Café','Taza'],'tienda':'Tienda'})
if __name__=='__main__':unittest.main(verbosity=2)
