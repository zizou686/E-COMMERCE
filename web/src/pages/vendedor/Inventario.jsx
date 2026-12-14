import { useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Campo, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { listarInventarioCompleto, stockBajoActivo } from '../../utils/inventario'

function disponibilidad(p) {
  if (p.estado === 'AGOTADO') return ['Agotado','bad']
  if (p.estado !== 'ACTIVO') return ['No publicado','in']
  if (stockBajoActivo(p)) return ['Pocas existencias','wa']
  return ['Disponible','ok']
}
export default function Inventario() {
  const {usuario}=useAuth(), idV=usuario.vendedor?.id_vendedor
  const lista=useApi(()=>listarInventarioCompleto(productos,idV),[idV]), accion=useAccion()
  const [sel,setSel]=useState(null),[stock,setStock]=useState(''),[minimo,setMinimo]=useState('')
  const abrir=p=>{setSel(p);setStock(String(p.stock));setMinimo(String(p.stock_minimo));accion.setError('')}
  const guardar=async()=>{
    const s=Number(stock),m=Number(minimo)
    if(!stock.trim()||!minimo.trim()||![s,m].every(x=>Number.isInteger(x)&&x>=0&&x<=2147483647))return accion.setError('Escribe cantidades enteras de 0 o más.')
    if(await accion.ejecutar(()=>productos.editar(sel.id_producto,{stock:s,stock_minimo:m}),'Inventario actualizado',{confirmacion:{titulo:'¿Guardar estas existencias?',detalle:<><p>{sel.nombre}</p><p>Disponibles: {s} · Mínimo: {m}</p></>,aceptar:'Sí, guardar'}})){setSel(null);lista.recargar()}
  }
  return <><Encabezado titulo="Inventario" subtitulo="Consulta y actualiza las existencias de tus productos."><Boton onClick={lista.recargar} disabled={lista.cargando}>Actualizar</Boton></Encabezado>
    <Carga estado={lista}>{filas=>{const bajos=filas.filter(stockBajoActivo);return <>{bajos.length>0&&<div className="bn" role="status"><b>{bajos.length} producto{bajos.length===1?'':'s'} activo{bajos.length===1?'':'s'}</b> {bajos.length===1?'tiene':'tienen'} pocas existencias.</div>}<Panel><Tabla filas={filas} clave={p=>p.id_producto} columnas={[
      {titulo:'Producto',celda:p=>p.nombre},{titulo:'Stock actual',celda:p=><><b>{p.stock}</b><div className="br"><i style={{width:`${Math.min(100,p.stock/Math.max(p.stock_minimo*3,1)*100)}%`}}/></div></>},{titulo:'Stock mínimo',celda:p=>p.stock_minimo},{titulo:'Disponibilidad',celda:p=>{const [t,k]=disponibilidad(p);return <Chip tipo={k}>{t}</Chip>}},{titulo:'Estado',celda:p=><Chip estado={p.estado}/>},{titulo:'Acción',celda:p=><Boton onClick={()=>abrir(p)}>{p.stock===0?'Registrar entrada':'Actualizar stock'}</Boton>}
    ]}/></Panel></>}}</Carga>
    <Modal abierto={!!sel} alCerrar={()=>{if(!accion.ocupado)setSel(null)}} titulo="Actualizar stock"><p>{sel?.nombre} · Disponibles: {sel?.stock}</p><div className="fr"><Campo etiqueta="Nuevo stock" id="ns" type="number" min="0" step="1" value={stock} onChange={e=>setStock(e.target.value)}/><Campo etiqueta="Stock mínimo" id="nm" type="number" min="0" step="1" value={minimo} onChange={e=>setMinimo(e.target.value)}/></div><p className="fe" role="alert">{accion.error}</p><div className="ac"><Boton disabled={accion.ocupado} onClick={()=>setSel(null)}>Cancelar</Boton><Boton variante="g" disabled={accion.ocupado} onClick={guardar}>Guardar</Boton></div></Modal>
  </>
}
