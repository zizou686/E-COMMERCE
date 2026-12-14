import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
// Load the actual source as an ES module regardless of package.json in the extracted ZIP.
async function modulo(path) {
  return import('data:text/javascript;base64,' + (await readFile(new URL(path, import.meta.url))).toString('base64'))
}
const {tituloPedido} = await modulo('../web/src/utils/resumenPedido.js')
const {stockBajoActivo,listarInventarioCompleto} = await modulo('../web/src/utils/inventario.js')
test('Nombre histórico de un artículo',()=>assert.equal(tituloPedido({nombres_productos:['Café']}),'Café'))
test('Varios artículos, sin repetir nombres',()=>assert.equal(tituloPedido({nombres_productos:['Café','Café','Taza','Libro']}),'Café y 2 productos más'))
test('Nombre del detalle de la compra y alternativa segura',()=>{assert.equal(tituloPedido({detalles:[{nombre_producto_compra:'Libro'}]}),'Libro');assert.equal(tituloPedido({}),'Tu compra')})
test('Solo el stock bajo de productos activos genera alerta',()=>{
 for(const estado of ['BORRADOR','PENDIENTE_REVISION','RECHAZADO','INACTIVO','AGOTADO']) assert.equal(stockBajoActivo({estado,stock:0,stock_minimo:5}),false)
 assert.equal(stockBajoActivo({estado:'ACTIVO',stock:5,stock_minimo:5}),true)
 assert.equal(stockBajoActivo({estado:'ACTIVO',stock:6,stock_minimo:5}),false)
})
test('Consulta paginada mantiene vendedor, filtro y todos los resultados',async()=>{
 const llamadas=[];const datos=Array.from({length:205},(_,i)=>({id_producto:i+1}))
 const productos={listar:async params=>{llamadas.push(params);return datos.slice(params.offset,params.offset+params.limit)}}
 assert.equal((await listarInventarioCompleto(productos,10,{estado:'ACTIVO'})).length,205)
 assert.deepEqual(llamadas.map(p=>[p.id_vendedor,p.estado,p.offset]),[[10,'ACTIVO',0],[10,'ACTIVO',200]])
})
