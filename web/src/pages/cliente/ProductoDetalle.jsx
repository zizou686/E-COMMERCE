import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { carrito, productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
import AyudaCliente from '../../components/AyudaCliente'
import { useCarrito } from '../../layouts/ClienteLayout'
import { dinero, imagenSegura } from '../../utils/formato'
export default function ProductoDetalle() {
  const { idProducto } = useParams()
  const navigate = useNavigate()
  const { setCarrito } = useCarrito()
  const prod = useApi(() => productos.obtener(idProducto), [idProducto])
  const [cant, setCant] = useState(1)
  const [agregado, setAgregado] = useState(false)
  const accion = useAccion()
  const confirmar = useConfirmacionCliente()
  const agregar = async (p, comprar) => {
    if (accion.ocupado || !p.disponible || cant > p.stock) return
    if (!await confirmar({ titulo: comprar ? '¿Continuar a la compra?' : '¿Agregar al carrito?', aceptar: comprar ? 'Sí, continuar' : 'Sí, agregar', detalle: <><p>{comprar ? 'Revisa lo que elegiste antes de continuar a tu compra.' : 'Revisa el producto y la cantidad.'}</p><div className="resumen-confirmacion"><b>{p.nombre}</b><p>Cantidad: {cant}</p><p>Subtotal: {dinero(Number(p.precio) * cant)}</p></div></> })) return
    setAgregado(false)
    const c = await accion.ejecutar(() => carrito.agregar(p.id_producto, cant), comprar ? null : 'Agregado al carrito')
    if (c) { setCarrito(c); setAgregado(true); if (comprar) navigate('/tienda/pago') }
  }
  return <Carga estado={prod}>{(p) => {
    const img = imagenSegura(p.imagenes?.[0])
    const disponible = p.disponible && cant <= p.stock
    return <div className="pn" style={{ minHeight: 0 }}>
      <div className="dt2">
        <div className="ph" style={{ aspectRatio: 1, cursor: 'default' }}>{img ? <img src={img} alt={p.nombre} referrerPolicy="no-referrer" /> : 'Sin imagen'}</div>
        <div>
          {p.categorias.map((c) => <span key={c.id_categoria} className="ch in" style={{ marginRight: 6 }}>{c.nombre}</span>)}
          <span className="ch ok">{p.edad_minima ? `Edad recomendada: ${p.edad_minima}+ años` : 'Para todas las edades'}</span>
          <h1 style={{ margin: '12px 0 4px' }}>{p.nombre}</h1><small className="mu">Vendido por {p.nombre_tienda}</small>
          <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--pt)', marginTop: 8 }}>{dinero(p.precio)}</div>
          <p className="ok2">{p.disponible ? `Quedan ${p.stock} unidades` : 'Agotado'}</p>
          <AyudaCliente titulo="¿Cómo agrego este producto?">Elige cuántas unidades necesitas. Puedes guardarlas en el carrito o continuar para revisar tu compra.</AyudaCliente>
          <b>Descripción del producto:</b><p className="sub" style={{ margin: '6px 0 16px' }}>{p.descripcion || 'Sin descripción.'}</p>
          {p.etiquetas.length > 0 && <div><b>Etiquetas:</b> {p.etiquetas.map((t) => <span key={t} style={{ color: 'var(--pt)', marginRight: 4 }}>#{t}</span>)}</div>}
          <div className="sp" style={{ margin: '20px 0' }}><b>Cantidad:</b><Boton aria-label="Disminuir cantidad" disabled={cant <= 1 || accion.ocupado} onClick={() => setCant(Math.max(1, cant - 1))}>−</Boton><b aria-live="polite">{cant}</b><Boton aria-label="Aumentar cantidad" disabled={!p.disponible || cant >= p.stock || accion.ocupado} onClick={() => setCant(Math.min(p.stock || 1, cant + 1))}>+</Boton></div>
          <p>Subtotal: <b>{dinero(Number(p.precio) * cant)}</b></p>
          <div className="ac" style={{ justifyContent: 'flex-start' }}><Boton variante="g" disabled={!disponible} aria-disabled={accion.ocupado || !disponible} onClick={() => agregar(p, false)}>{accion.ocupado ? 'Agregando…' : 'Agregar al carrito'}</Boton><Boton variante="dk" disabled={!disponible} aria-disabled={accion.ocupado || !disponible} onClick={() => agregar(p, true)}>Comprar ahora</Boton></div>
          {agregado && <p role="status">Producto agregado. <Boton onClick={() => navigate('/tienda/carrito')}>Ver carrito</Boton></p>}
          <p className="fe" role="alert">{accion.error}</p>
        </div>
      </div>
    </div>
  }}</Carga>
}
