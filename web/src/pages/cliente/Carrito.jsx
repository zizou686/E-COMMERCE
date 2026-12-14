import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { carrito as api } from '../../api/endpoints'
import { Boton, Tabla, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
import AyudaCliente from '../../components/AyudaCliente'
import { useCarrito } from '../../layouts/ClienteLayout'
import { dinero } from '../../utils/formato'
export default function Carrito() {
  const navigate = useNavigate()
  const { carrito, setCarrito, recargarCarrito } = useCarrito()
  const accion = useAccion()
  const confirmar = useConfirmacionCliente()
  useEffect(() => { recargarCarrito() }, [recargarCarrito])
  const cantidad = async (it, n) => {
    if (n < 1 || n > it.stock) return
    const c = await accion.ejecutar(() => api.cambiarCantidad(it.id_producto, n))
    if (c) setCarrito(c)
  }
  const quitar = async (it) => {
    if (!await confirmar({ titulo: '¿Quitar del carrito?', aceptar: 'Sí, quitar', peligro: true, detalle: <p>Se quitará {it.nombre} de tu carrito. Podrás agregarlo otra vez desde la tienda.</p> })) return
    if (await accion.ejecutar(() => api.quitar(it.id_producto), 'Producto quitado')) recargarCarrito()
  }
  const n = carrito.items.length
  if (!n) return <div className="pn" style={{ minHeight: 0 }}><h1>Tu carrito de compras</h1><p className="em">Tu carrito está vacío. Explora la tienda y agrega algo que te guste.</p><Boton variante="g" onClick={() => navigate('/tienda')}>Ir al catálogo</Boton></div>
  const problemas = carrito.advertencias?.length > 0 || carrito.items.some((i) => !i.disponible)
  return <div className="pn" style={{ minHeight: 0 }}>
    <h1>Tu carrito ({n} producto{n > 1 ? 's' : ''})</h1>
    <AyudaCliente siempre titulo="Revisa lo que vas a comprar">Cambia las cantidades con + y −, o quita lo que ya no necesites. Cuando esté listo, continúa para elegir dónde recibir tu pedido.</AyudaCliente>
    {problemas ? <div className="bn" role="alert"><b>Algunos productos necesitan tu atención.</b><ul>{(carrito.advertencias ?? []).map((a) => <li key={a}>{a}</li>)}</ul><p>Reduce la cantidad o quita los productos que no estén disponibles.</p></div> : <div className="bn" style={{ background: 'var(--ob)', color: 'var(--ot)', borderColor: 'var(--ot)' }} role="status">Todos tus productos están disponibles.</div>}
    {accion.error && <div className="bn" role="alert">{accion.error}</div>}
    <div className="cliente-tabla"><Tabla filas={carrito.items} clave={(i) => i.id_producto} columnas={[
      { titulo: 'Producto', celda: (i) => <><b>{i.nombre}</b><small className="mu">Quedan {i.stock} unidades</small></> },
      { titulo: 'Cantidad', celda: (i) => <span className="sp"><Boton aria-label={`Menos ${i.nombre}`} disabled={accion.ocupado || i.cantidad <= 1 || i.stock < 1} onClick={() => cantidad(i, Math.min(i.stock, i.cantidad - 1))}>−</Boton><b>{i.cantidad}</b><Boton aria-label={`Más ${i.nombre}`} disabled={accion.ocupado || i.cantidad >= i.stock} onClick={() => cantidad(i, i.cantidad + 1)}>+</Boton></span> },
      { titulo: 'Precio unitario', celda: (i) => dinero(i.precio_unitario) }, { titulo: 'Subtotal', celda: (i) => <b>{dinero(i.subtotal)}</b> },
      { titulo: 'Acciones', oculto: true, celda: (i) => <Boton variante="r" aria-label={`Quitar ${i.nombre}`} disabled={accion.ocupado} onClick={() => quitar(i)}>Quitar</Boton> },
    ]} /></div>
    <div style={{ maxWidth: 340, marginLeft: 'auto', marginTop: 16 }}><div className="cl" style={{ justifyContent: 'space-between' }}><span>Subtotal:</span><b>{dinero(carrito.total)}</b></div><div className="cl" style={{ justifyContent: 'space-between' }}><span>Envío estimado:</span><b className="gt">Gratis</b></div><p style={{ fontSize: 20, display: 'flex', justifyContent: 'space-between', margin: '12px 0' }}><b>Total:</b><b style={{ color: 'var(--pt)' }}>{dinero(carrito.total)}</b></p><Boton variante="g" className="w" disabled={problemas || accion.ocupado} onClick={() => navigate('/tienda/pago')}>Continuar con la compra →</Boton></div>
  </div>
}
