import { Chip, Tabla } from './ui'
import { dinero, fechaHora, textoEstado } from '../utils/formato'

/** Línea de tiempo con el historial de estados del pedido (GET /pedidos/{id}/historial). */
export function Historial({ historial }) {
  if (!historial?.length) return <p className="em">Sin movimientos registrados.</p>
  const lista = [...historial].reverse()
  return (
    <ol className="tl">
      {lista.map((h, i) => (
        <li key={h.id_historial} className={i === 0 ? 'act' : 'd'}>
          <b>{textoEstado(h.estado_nuevo)}</b>
          {i === 0 && ' (actual)'}
          <small>
            {fechaHora(h.fecha_cambio)} · {h.origen_cambio}
            {h.detalle ? ` · ${h.detalle}` : ''}
          </small>
        </li>
      ))}
    </ol>
  )
}

/** Productos, totales, dirección y envío de un pedido (PedidoOut). */
export function InfoPedido({ pedido: p }) {
  const d = p.direccion_entrega ?? {}
  const dir = [d.calle, d.numero_exterior, d.colonia, d.municipio, d.estado, d.codigo_postal && `C.P. ${d.codigo_postal}`]
    .filter(Boolean)
    .join(', ')
  return (
    <>
      <Tabla
        columnas={[
          { titulo: 'Producto', celda: (x) => x.nombre_producto_compra },
          { titulo: 'Cantidad', celda: (x) => x.cantidad },
          { titulo: 'Precio', celda: (x) => dinero(x.precio_unitario) },
          { titulo: 'Subtotal', celda: (x) => dinero(x.subtotal ?? x.cantidad * x.precio_unitario) },
        ]}
        filas={p.detalles}
        clave={(x) => x.id_producto}
      />
      <h3>Comprador</h3>
      {p.cliente ?? '—'}
      <h3>Dirección de entrega</h3>
      {dir || '—'}
      <h3>Fechas</h3>
      Pago: {fechaHora(p.fecha_pago)}
      <br />
      Límite para enviar: {fechaHora(p.fecha_limite_envio)}
      {p.envio && (
        <>
          <h3>Envío</h3>
          Guía: {p.envio.id_envio_externo ?? '—'} · <Chip estado={p.envio.estado} />
          <br />
          C.P. {p.envio.codigo_postal_origen} → C.P. {p.envio.codigo_postal_destino} · Entrega estimada: {p.envio.fecha_estimada_entrega ?? '—'}
        </>
      )}
    </>
  )
}
