import {useState} from 'react'
import {incidencias} from '../../api/endpoints'
import {useApi} from '../../hooks/useApi'
import {Boton,Carga,Chip,Encabezado,Modal,Panel,Tabla,useAccion} from '../../components/ui'
import {DetalleIncidencia,esReporte,tiposIncidencia} from '../../components/DetalleIncidencia'
import {fechaHora} from '../../utils/formato'
const previos=['PENDIENTE_ENTREGA','EN_PREPARACION','LISTO_PARA_ENVIO']
export default function Incidencias(){
  const [estado,setEstado]=useState('ABIERTA'),[sel,setSel]=useState(null),[texto,setTexto]=useState(''),[horas,setHoras]=useState('24')
  const lista=useApi(()=>incidencias.listar({estado,limit:200}),[estado]), accion=useAccion()
  const abrir=i=>{setSel(i);setTexto('');setHoras('24');accion.setError('')}
  const cerrar=()=>{if(!accion.ocupado)setSel(null)}
  const resolver=async(operacion='REGISTRAR')=>{
    if(!texto.trim())return accion.setError('Escribe una respuesta antes de enviarla.')
    const datos={accion:operacion,resolucion:texto.trim()}
    if(operacion==='PRORROGA'){
      const n=Number(horas);if(!Number.isInteger(n)||n<1||n>720)return accion.setError('Elige entre 1 y 720 horas.');datos.horas_prorroga=n
    }
    const peligro=operacion==='CANCELAR_PEDIDO'
    const titulo=peligro?'¿Cancelar este pedido?':operacion==='PRORROGA'?'¿Ampliar el plazo de envío?':'¿Enviar esta respuesta?'
    const detalle=<><p>{peligro?'Revisa el motivo de la cancelación.':operacion==='PRORROGA'?`El vendedor tendrá ${datos.horas_prorroga} horas adicionales.`:'Revisa tu mensaje antes de enviarlo.'}</p><div className="bx" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{datos.resolucion}</div></>
    if(await accion.ejecutar(()=>incidencias.resolver(sel.id_incidencia,datos),'Respuesta registrada',{confirmacion:{titulo,detalle,aceptar:peligro?'Cancelar pedido':'Sí, enviar',peligro}})){setSel(null);lista.recargar()}
  }
  const operativa=sel&&!esReporte(sel)&&previos.includes(sel.contexto?.estado_pedido)
  return <><Encabezado titulo="Incidencias" subtitulo="Consulta los problemas de los pedidos y responde a cada reporte."><Boton onClick={lista.recargar} disabled={lista.cargando}>Actualizar</Boton></Encabezado>
    <div className="seg" style={{marginBottom:16}} aria-label="Estado de los reportes">{[['ABIERTA','Pendientes'],['RESUELTA','Atendidos']].map(([v,t])=><button type="button" key={v} className="chp" aria-pressed={estado===v} onClick={()=>setEstado(v)}>{t}</button>)}</div>
    <Panel><Carga estado={lista}>{filas=><Tabla filas={filas} clave={i=>i.id_incidencia} vacio={estado==='ABIERTA'?'No hay reportes pendientes.':'Aún no hay reportes atendidos.'} columnas={[
      {titulo:'Reporte',celda:i=><><b>{tiposIncidencia[i.tipo]??'Incidencia'}</b><small className="mu">Referencia #{i.id_incidencia}</small><span style={{display:'block',maxWidth:280,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{i.descripcion}</span></>},
      {titulo:'Pedido',celda:i=><>#{i.id_pedido}<small className="mu">{i.contexto?.tienda??'—'}</small></>},
      {titulo:'Recibido',celda:i=>fechaHora(i.fecha_creacion)}, {titulo:'Estado',celda:i=><Chip estado={i.estado}/>},
      {titulo:'Detalle',celda:i=><Boton variante={i.estado==='ABIERTA'?'g':'t'} onClick={()=>abrir(i)}>{i.estado==='ABIERTA'?'Atender':'Ver detalle'}</Boton>}
    ]}/>}</Carga></Panel>
    <Modal abierto={!!sel} alCerrar={cerrar} titulo={sel?.estado==='RESUELTA'?'Detalle del reporte':'Atender reporte'}>{sel&&<><DetalleIncidencia incidencia={sel}/>{sel.estado==='ABIERTA'?<div style={{marginTop:18}}>
      <label htmlFor="resolucion-cliente" style={{display:'block',fontWeight:600,marginBottom:8}}>Escriba la resolución para el cliente</label>
      <textarea className="ta" id="resolucion-cliente" rows={4} maxLength={500} value={texto} disabled={accion.ocupado} placeholder="Explique qué ocurrió y cómo se atendió el problema…" onChange={e=>setTexto(e.target.value)}/><small className="mu">{texto.length}/500 caracteres</small>
      <p className="fe" role="alert">{accion.error}</p>
      {operativa&&<details style={{margin:'14px 0'}}><summary>Otras acciones del pedido</summary><p>Usa estas opciones solo si necesitas intervenir en el envío.</p>{sel.tipo==='INCUMPLIMIENTO_ENVIO'&&<><label htmlFor="horas-prorroga">Horas adicionales</label><input id="horas-prorroga" className="fi" type="number" min="1" max="720" value={horas} onChange={e=>setHoras(e.target.value)}/><Boton disabled={accion.ocupado||!texto.trim()} onClick={()=>resolver('PRORROGA')}>Ampliar plazo</Boton></>}<Boton variante="r" disabled={accion.ocupado||!texto.trim()} onClick={()=>resolver('CANCELAR_PEDIDO')}>Cancelar pedido</Boton></details>}
      <div className="ac"><Boton disabled={accion.ocupado} onClick={cerrar}>Cancelar</Boton><Boton variante="g" disabled={accion.ocupado||!texto.trim()} onClick={()=>resolver()}>{accion.ocupado?'Enviando…':'Enviar resolución'}</Boton></div></div>:<div className="ac"><Boton onClick={cerrar}>Cerrar</Boton></div>}</>}</Modal>
  </>
}
