import { Chip } from './ui'
import { fechaHora } from '../utils/formato'
export const tiposIncidencia = {
  INCUMPLIMIENTO_ENVIO:'Envío fuera de plazo', ERROR_INTEGRACION:'Problema con la paquetería',
  DEMORA_PREPARACION:'Demora en preparación', REPORTE_COMPRADOR:'Reporte del comprador', REPORTE_VENDEDOR:'Reporte del vendedor', REPORTE_RESUELTO:'Reporte atendido'
}
export const esReporte = i => ['REPORTE_COMPRADOR','REPORTE_VENDEDOR'].includes(i.tipo)
export function DetalleIncidencia({ incidencia:i }) {
  return <div className="detalle-incidencia" style={{display:'grid',gap:14,overflowWrap:'anywhere'}}>
    <div style={{display:'flex',gap:10,alignItems:'center',flexWrap:'wrap'}}><b>{tiposIncidencia[i.tipo]??'Incidencia'}</b><Chip estado={i.estado}/></div>
    <div className="bx"><small className="mu">Referencia #{i.id_pedido}{i.contexto?.tienda ? ` · ${i.contexto.tienda}` : ''}</small><small className="mu">Recibido el {fechaHora(i.fecha_creacion)}</small>{i.contexto?.estado_pedido && <small className="mu">Estado del pedido: <Chip estado={i.contexto.estado_pedido}/></small>}</div>
    <section><h3 style={{margin:'0 0 8px'}}>¿Qué ocurrió?</h3><div className="bx" style={{whiteSpace:'pre-wrap'}}>{i.descripcion}</div></section>
    {i.estado==='RESUELTA'&&<section><h3 style={{margin:'0 0 8px'}}>Respuesta enviada</h3><div className="bx" style={{whiteSpace:'pre-wrap'}}>{i.resolucion||'Sin mensaje registrado.'}</div><small className="mu">{fechaHora(i.fecha_resolucion)}</small></section>}
  </div>
}
