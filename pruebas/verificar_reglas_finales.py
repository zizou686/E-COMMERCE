"""Isolated tests for the new route bodies. Uses SQLite and lightweight stand-ins,
not the full application; run with the API virtual environment from repo root.
Does not connect to PostgreSQL, invoke HTTP, or modify real data.
"""
import ast
from pathlib import Path
from types import SimpleNamespace as NS
from unittest.mock import Mock
import unittest
from pydantic import BaseModel, Field, field_validator, ValidationError
from sqlalchemy import Integer, String, ForeignKey, create_engine, select
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship, Session

ROOT=Path(__file__).resolve().parents[1]
class Base(DeclarativeBase): pass
class Producto(Base):
    __tablename__='productos'
    id_producto: Mapped[int]=mapped_column(primary_key=True)
    id_vendedor: Mapped[int]=mapped_column()
    estado: Mapped[str]=mapped_column(String)
    motivo_rechazo: Mapped[str|None]=mapped_column(String,nullable=True)
class Compra(Base):
    __tablename__='compras'
    id_compra: Mapped[int]=mapped_column(primary_key=True)
    id_usuario: Mapped[int]=mapped_column()
class Pedido(Base):
    __tablename__='pedidos'
    id_pedido: Mapped[int]=mapped_column(primary_key=True)
    id_vendedor: Mapped[int]=mapped_column()
    id_compra: Mapped[int]=mapped_column(ForeignKey('compras.id_compra'))
    compra: Mapped[Compra]=relationship()
class IncidenciaPedido(Base):
    __tablename__='incidencias_pedido'
    id_incidencia: Mapped[int]=mapped_column(primary_key=True)
    id_pedido: Mapped[int]=mapped_column()
    tipo: Mapped[str]=mapped_column(String)
    descripcion: Mapped[str]=mapped_column(String)
    estado: Mapped[str]=mapped_column(String)
class Prohibido(Exception): pass
class Conflicto(Exception): pass
class NoEncontrado(Exception): pass

def cargar(archivo,nombres,ns):
    arbol=ast.parse((ROOT/'api/app/routers'/archivo).read_text(encoding='utf-8'))
    nodos=[]
    for n in arbol.body:
        if isinstance(n,(ast.FunctionDef,ast.ClassDef)) and n.name in nombres:
            if isinstance(n,ast.FunctionDef): n.decorator_list=[]
            nodos.append(n)
    # Keep class validators, but avoid evaluating annotations against the full app.
    futuro=ast.parse('from __future__ import annotations').body[0]
    for n in nodos:
        if isinstance(n,ast.FunctionDef):
            n.args.defaults=[ast.Constant(None) if isinstance(x,ast.Call) else x for x in n.args.defaults]
    exec(compile(ast.fix_missing_locations(ast.Module(body=[futuro,*nodos],type_ignores=[])),archivo,'exec'),ns)
    return ns

def vendedor_de(u):
    if not u.vendedor or u.vendedor.estado!='ACTIVO': raise Prohibido()
    return u.vendedor

class Pruebas(unittest.TestCase):
    def setUp(self):
        self.engine=create_engine('sqlite+pysqlite:///:memory:')
        Base.metadata.create_all(self.engine)
        self.db=Session(self.engine)
        self.db.add_all([Producto(id_producto=1,id_vendedor=10,estado='PENDIENTE_REVISION'),Producto(id_producto=2,id_vendedor=10,estado='ACTIVO'),Compra(id_compra=1,id_usuario=20),Pedido(id_pedido=1,id_vendedor=10,id_compra=1)])
        self.db.commit()
        self.notif=Mock()
        self.actualizar=Mock(return_value=NS(estado='BORRADOR'))
        ns=dict(globals(),notif=self.notif,svc=NS(serializar=lambda p:p,actualizar=self.actualizar),BORRADOR='BORRADOR',RECHAZADO='RECHAZADO',PENDIENTE_REVISION='PENDIENTE_REVISION',ABIERTA='ABIERTA')
        self.p=cargar('productos.py',{'_bloquear','retirar_revision','editar_borrador'},ns.copy())
        self.r=cargar('pedidos.py',{'ReporteIn','_pedido_y_tipo','listar_reportes','crear_reporte'},ns.copy())
        # Rebuild validation models if needed for dynamically evaluated source.
        self.r['ReporteIn'].model_rebuild(_types_namespace=self.r)
        self.v=NS(id_vendedor=10,estado='ACTIVO')
        self.buyer=NS(id_usuario=20,nombres_roles=['COMPRADOR'],vendedor=None)
        self.seller=NS(id_usuario=30,nombres_roles=['VENDEDOR'],vendedor=self.v)
    def tearDown(self):
        self.db.close();self.engine.dispose()
    def reporte(self,texto='El pedido necesita revisión.'):
        return self.r['ReporteIn'](descripcion=texto)
    def test_retirar_propio(self):
        p=self.p['retirar_revision'](1,self.v,self.db)
        self.assertEqual(p.estado,'BORRADOR');self.notif.notificar_admins.assert_called_once()
    def test_retirar_ajeno(self):
        with self.assertRaises(Prohibido):self.p['retirar_revision'](1,NS(id_vendedor=99),self.db)
    def test_no_retirar_activo(self):
        with self.assertRaises(Conflicto):self.p['retirar_revision'](2,self.v,self.db)
    def test_editar_tras_retirar(self):
        self.p['retirar_revision'](1,self.v,self.db)
        self.p['editar_borrador'](1,NS(nombre='Corregido'),self.v,self.db)
        self.actualizar.assert_called_once()
    def test_edicion_no_permite_activos_ni_pendientes(self):
        for producto in (1,2):
            with self.assertRaises(Conflicto):self.p['editar_borrador'](producto,NS(nombre='Corregido'),self.v,self.db)
        self.actualizar.assert_not_called()
    def test_edicion_ajena(self):
        with self.assertRaises(Prohibido):self.p['editar_borrador'](1,NS(nombre='Corregido'),NS(id_vendedor=99),self.db)
        self.actualizar.assert_not_called()
    def test_reportes_por_rol_y_pedido(self):
        crear=self.r['crear_reporte'];listar=self.r['listar_reportes']
        crear(1,self.reporte(),self.buyer,self.db)
        with self.assertRaises(Prohibido):crear(1,self.reporte(),self.seller,self.db)
        self.assertEqual([x.tipo for x in listar(1,self.buyer,self.db)],['REPORTE_COMPRADOR'])
        self.assertEqual(listar(1,self.seller,self.db),[])
        self.notif.notificar_admins.assert_not_called()
    def test_reporte_ajeno(self):
        with self.assertRaises(Prohibido):self.r['crear_reporte'](1,self.reporte(),NS(id_usuario=99,nombres_roles=['COMPRADOR'],vendedor=None),self.db)
    def test_reporte_duplicado(self):
        crear=self.r['crear_reporte'];crear(1,self.reporte(),self.buyer,self.db)
        with self.assertRaises(Conflicto):crear(1,self.reporte(),self.buyer,self.db)
    def test_reporte_vendedor_suspendido(self):
        u=NS(id_usuario=30,nombres_roles=['VENDEDOR'],vendedor=NS(id_vendedor=10,estado='SUSPENDIDO'))
        with self.assertRaises(Prohibido):self.r['crear_reporte'](1,self.reporte(),u,self.db)
    def test_reporte_vacio(self):
        with self.assertRaises(ValidationError):self.reporte(' '*30)
    def test_reporte_reabierto_despues_resolucion(self):
        crear=self.r['crear_reporte'];inc=crear(1,self.reporte(),self.buyer,self.db)
        inc.estado='RESUELTA';self.db.commit();nuevo=crear(1,self.reporte(),self.buyer,self.db)
        self.assertNotEqual(nuevo.id_incidencia,inc.id_incidencia)
if __name__=='__main__':unittest.main(verbosity=2)
