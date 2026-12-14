import { Chip, Tabla } from './ui'
import '../panel-final.css'
import { dinero, fechaHora, textoEstado } from '../utils/formato'

// Display the chronological history and mark terminal states as completed, never as pending.
export function Historial({ historial }) {
  if (!historial?.length) return <p className="em">Sin movimientos registrados.</p>
  const origen = {ADMIN:'Administración',VENDEDOR:'Vendedor',COMPRADOR:'Comprador',SIMULADOR:'Simulador de entregas',SISTEMA:'Sistema'}
  const lista = [...historial].sort((a,b) => a.id_historial - b.id_historial)
  return <ol className="tl historial-pedido">{lista.map((h,i) => {
    const ultimo = i === lista.length - 1
    const final = ultimo && ['ENTREGADO','CANCELADO'].includes(h.estado_nuevo)
    return <li key={h.id_historial} className={final ? (h.estado_nuevo === 'ENTREGADO' ? 'finalizado' : 'cancelado') : ultimo ? 'act' : 'd'}>
      <b>{textoEstado(h.estado_nuevo)}</b>{ultimo && (final ? ' (finalizado)' : ' (actual)')}
      <small>{fechaHora(h.fecha_cambio)}{h.origen_cambio ? ` · ${origen[h.origen_cambio] ?? textoEstado(h.origen_cambio)}` : ''}{h.detalle ? ` · ${h.detalle}` : ''}</small>
    </li>
  })}</ol>
}
export function InfoPedido({ pedido: p, vistaComprador = false }) {
  const d = p.direccion_entrega ?? {}
  const dir = [d.calle,d.numero_exterior,d.colonia,d.municipio,d.estado,d.codigo_postal && `C.P. ${d.codigo_postal}`].filter(Boolean).join(', ')
  return <>
    <div className="pedido-tabla"><Tabla columnas={[
      {titulo:'Producto',celda:x=>x.nombre_producto_compra},
      {titulo:'Cantidad',celda:x=>x.cantidad},
      {titulo:'Precio',celda:x=>dinero(x.precio_unitario)},
      {titulo:'Subtotal',celda:x=>dinero(x.subtotal??x.cantidad*x.precio_unitario)}
    ]} filas={p.detalles} clave={x=>x.id_producto}/></div>
    <dl className="pedido-datos">
      {!vistaComprador && <div><dt>Comprador</dt><dd>{p.cliente??'—'}</dd></div>}
      <div><dt>Dirección de entrega</dt><dd>{dir||'—'}</dd></div>
      <div><dt>Fecha de pago</dt><dd>{fechaHora(p.fecha_pago)}</dd></div>
      {!vistaComprador && <div><dt>{p.estado === 'ENTREGADO' ? 'Fecha límite original de envío' : 'Límite para enviar'}</dt><dd>{fechaHora(p.fecha_limite_envio)}</dd></div>}
      {!vistaComprador && p.envio && <>
        <div><dt>Guía de envío</dt><dd>{p.envio.id_envio_externo??'—'} <Chip estado={p.envio.estado}/></dd></div>
        <div><dt>Origen y destino</dt><dd>C.P. {p.envio.codigo_postal_origen} → C.P. {p.envio.codigo_postal_destino}</dd></div>
        <div><dt>{p.estado==='ENTREGADO'?'Entrega confirmada':'Entrega estimada'}</dt><dd>{p.estado==='ENTREGADO'?fechaHora(p.envio.fecha_entrega_real):p.envio.fecha_estimada_entrega??'—'}</dd></div>
      </>}
    </dl>
  </>
}
