import {useId,useState} from 'react'
import {api,id} from '../api/cliente'
import {useApi} from '../hooks/useApi'
import {Boton,Carga,Chip,useAccion} from './ui'
import {useConfirmacionCliente} from './ConfirmacionCliente'
import {fechaHora} from '../utils/formato'
export default function ReportePedido({pedido}) {
  const ruta=`/pedidos/${id(pedido.id_pedido)}/reportes`, lista=useApi(()=>api.get(ruta),[ruta]), accion=useAccion(), confirmar=useConfirmacionCliente(), campoId=useId()
  const [abierto,setAbierto]=useState(false),[texto,setTexto]=useState('')
  const enviar=async(e)=>{
    e.preventDefault();const descripcion=texto.trim()
    if(descripcion.length<10){accion.setError('Describe el problema con al menos 10 caracteres.');return}
    if(!await confirmar({titulo:'¿Enviar este reporte?',detalle:<><p>¿Quieres enviar este mensaje al equipo de atención?</p><div className="bx" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{descripcion}</div></>,aceptar:'Enviar reporte'}))return
    if(await accion.ejecutar(()=>api.post(ruta,{descripcion}),'Enviamos tu reporte. Gracias por avisarnos.',{sinConfirmacion:true})){setTexto('');setAbierto(false);lista.recargar()}
  }
  return <section className="reporte-pedido" aria-label="Reportes del pedido"><h3 style={{marginTop:0}}>¿Tienes un problema con este pedido?</h3><p>Cuéntanos qué ocurrió. Nuestro equipo revisará tu mensaje y te responderá aquí. No incluyas contraseñas ni datos de pago.</p>
    <Carga estado={lista}>{filas=><>{filas.map(r=><div className="bx" style={{marginBottom:10}} key={r.id_incidencia}><b>Reporte #{r.id_incidencia}</b> <Chip estado={r.estado}/><small className="mu">{fechaHora(r.fecha_creacion)}</small><p>{r.descripcion}</p>{r.resolucion&&<p><b>Respuesta:</b> {r.resolucion}</p>}</div>)}{!filas.some(r=>r.estado==='ABIERTA')&&!abierto&&<Boton variante="g" onClick={()=>setAbierto(true)}>Reportar un problema</Boton>}{filas.some(r=>r.estado==='ABIERTA')&&<p className="mu">Ya hay un reporte abierto. Consulta aquí su respuesta.</p>}</>}</Carga>
    {abierto&&<form onSubmit={enviar}><label htmlFor={campoId}>Describe lo ocurrido</label><textarea className="ta" id={campoId} minLength={10} maxLength={1000} required rows={4} value={texto} disabled={accion.ocupado} onChange={e=>setTexto(e.target.value)}/><small>{texto.length}/1000</small><div className="ac"><Boton disabled={accion.ocupado} onClick={()=>{setAbierto(false);accion.setError('')}}>Cancelar</Boton><Boton type="submit" variante="g" disabled={accion.ocupado}>Enviar reporte</Boton></div></form>}
    <p className="fe" role="alert">{accion.error}</p><Boton disabled={lista.cargando||accion.ocupado} onClick={lista.recargar}>Actualizar reportes</Boton>
  </section>
}
