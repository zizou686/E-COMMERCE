import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { reportes, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Encabezado, Modal, useAccion } from '../../components/ui'
import { tiposIncidencia } from '../../components/DetalleIncidencia'
import { dinero, fechaHora } from '../../utils/formato'

const tiposReporte = ['REPORTE_COMPRADOR','REPORTE_VENDEDOR','REPORTE_RESUELTO']
async function avisosAdministrativos() {
  const visibles = []
  for (let offset = 0; visibles.length < 8; offset += 100) {
    const lote = await usuarios.notificaciones({leida:false,limit:100,offset})
    visibles.push(...lote.filter(n=>!tiposReporte.includes(n.tipo)))
    if (lote.length < 100) break
  }
  return visibles.slice(0,8)
}
function DetalleAviso({aviso}) {
  return <div className="aviso-detalle"><p>{aviso.mensaje}</p><small className="mu">{fechaHora(aviso.fecha_creacion)}</small></div>
}
export default function Inicio(){
  const navigate=useNavigate(), resumen=useApi(()=>reportes.resumen(),[]), avisos=useApi(avisosAdministrativos,[])
  const accion=useAccion(),[sel,setSel]=useState(null)
  const recargar=()=>{resumen.recargar();avisos.recargar()}
  useEffect(()=>{
    const actualizar=()=>{if(document.visibilityState==='visible'){resumen.recargar();avisos.recargar()}}
    window.addEventListener('focus',actualizar);document.addEventListener('visibilitychange',actualizar)
    const timer=setInterval(actualizar,30000)
    return()=>{clearInterval(timer);window.removeEventListener('focus',actualizar);document.removeEventListener('visibilitychange',actualizar)}
  },[resumen.recargar,avisos.recargar])
  const leer=async n=>{if(await accion.ejecutar(()=>usuarios.marcarLeida(n.id_notificacion),null,{sinConfirmacion:true}))avisos.recargar()}
  return <><Encabezado titulo="Panel administrativo"><Boton disabled={resumen.cargando||avisos.cargando} onClick={recargar}>Actualizar</Boton></Encabezado><div className="dg">
    <Carga estado={resumen}>{r=>{const pe=r.pedidos_por_estado??{};const tarjetas=[['Usuarios registrados',r.usuarios,'/admin/clientes'],['Vendedores activos',r.vendedores_por_estado?.ACTIVO??0,'/admin/vendedores'],['Vendedores suspendidos',(r.vendedores_por_estado?.SUSPENDIDO??0)+(r.vendedores_por_estado?.INACTIVO??0),'/admin/vendedores',1],['Productos por revisar',r.productos_por_estado?.PENDIENTE_REVISION??0,'/admin/productos',1],['Pedidos en proceso',(pe.PENDIENTE_ENTREGA??0)+(pe.EN_PREPARACION??0)+(pe.LISTO_PARA_ENVIO??0)+(pe.ENVIADO??0),'/admin/pedidos'],['Pedidos entregados',pe.ENTREGADO??0,'/admin/pedidos'],['Incidencias abiertas',r.incidencias_abiertas,'/admin/incidencias',1],['Ingresos confirmados',dinero(r.ingresos_confirmados),null]];return <div className="k">{tarjetas.map(([l,v,ruta,rojo])=>{const contenido=<>{l}<b className={rojo&&v?'rt':undefined}>{v}</b></>;return ruta?<button key={l} className="c" onClick={()=>navigate(ruta)}>{contenido}</button>:<div key={l} className="c">{contenido}</div>})}</div>}}</Carga>
    <div className="al"><b>Notificaciones</b><p className="fe" role="alert">{accion.error}</p><Carga estado={avisos}>{lista=>lista.length?lista.map(n=><article key={n.id_notificacion} className="nt aviso-tarjeta"><b>{tiposIncidencia[n.tipo]??n.tipo.replaceAll('_',' ').toLowerCase()}</b><div style={{overflowWrap:'anywhere'}}>{n.mensaje}</div><small>{fechaHora(n.fecha_creacion)}</small><div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:8}}><Boton onClick={()=>setSel(n)}>Ver detalle</Boton><Boton disabled={accion.ocupado} onClick={()=>leer(n)}>Marcar como leída</Boton></div></article>):<p className="em" style={{padding:0}}>No tienes notificaciones pendientes.</p>}</Carga></div>
  </div><Modal abierto={!!sel} alCerrar={()=>setSel(null)} titulo="Detalle de la notificación">{sel&&<><DetalleAviso key={sel.id_notificacion} aviso={sel}/><div className="ac"><Boton onClick={()=>setSel(null)}>Cerrar</Boton></div></>}</Modal></>
}
