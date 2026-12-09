import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { carrito, productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, useAccion } from '../../components/ui'
import { useCarrito } from '../../layouts/ClienteLayout'
import { dinero, imagenSegura } from '../../utils/formato'

export default function ProductoDetalle() {
  const { idProducto } = useParams()
  const navigate = useNavigate()
  const { setCarrito } = useCarrito()
  const prod = useApi(() => productos.obtener(idProducto), [idProducto])
  const [cant, setCant] = useState(1)
  const accion = useAccion()

  const agregar = async (p, comprar) => {
    const c = await accion.ejecutar(() => carrito.agregar(p.id_producto, cant), comprar ? null : 'Agregado al carrito')
    if (c) {
      setCarrito(c)
      if (comprar) navigate('/tienda/pago')
    }
  }

  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <Boton onClick={() => navigate('/tienda')}>Volver al catálogo</Boton>
      </div>
      <Carga estado={prod}>
        {(p) => {
          const img = imagenSegura(p.imagenes?.[0])
          return (
            <div className="pn" style={{ minHeight: 0 }}>
              <div className="dt2">
                <div className="ph" style={{ aspectRatio: 1, cursor: 'default' }}>
                  {img ? <img src={img} alt={p.nombre} referrerPolicy="no-referrer" /> : 'Imagen ampliada del producto'}
                </div>
                <div>
                  {p.categorias.map((c) => <span key={c.id_categoria} className="ch in" style={{ marginRight: 6 }}>{c.nombre.toUpperCase()}</span>)}
                  <span className="ch ok">{p.edad_minima ? `Edad recomendada: ${p.edad_minima}+ años` : 'Para todas las edades'}</span>
                  <h1 style={{ margin: '12px 0 4px' }}>{p.nombre}</h1>
                  <small className="mu">Vendido por {p.nombre_tienda}</small>
                  <div style={{ fontSize: 24, fontWeight: 700, color: 'var(--pt)', marginTop: 8 }}>{dinero(p.precio)}</div>
                  <p className="ok2">{p.disponible ? `Stock disponible: ${p.stock} unidades` : 'Agotado'}</p>
                  <b>Descripción del producto:</b>
                  <p className="sub" style={{ margin: '6px 0 16px' }}>{p.descripcion || 'Sin descripción.'}</p>
                  {p.etiquetas.length > 0 && (
                    <div>
                      <b>Etiquetas:</b> {p.etiquetas.map((t) => <span key={t} style={{ color: 'var(--pt)', marginRight: 4 }}>#{t}</span>)}
                    </div>
                  )}
                  <div className="sp" style={{ margin: '20px 0' }}>
                    <b>Cantidad:</b>
                    <Boton aria-label="Menos" onClick={() => setCant(Math.max(1, cant - 1))}>−</Boton>
                    <b aria-live="polite">{cant}</b>
                    <Boton aria-label="Más" onClick={() => setCant(Math.min(p.stock || 1, cant + 1))}>+</Boton>
                  </div>
                  <div className="ac" style={{ justifyContent: 'flex-start' }}>
                    <Boton variante="g" disabled={!p.disponible || accion.ocupado} onClick={() => agregar(p, false)}>Agregar al carrito</Boton>
                    <Boton variante="dk" disabled={!p.disponible || accion.ocupado} onClick={() => agregar(p, true)}>Comprar ahora</Boton>
                  </div>
                  <p className="fe" role="alert">{accion.error}</p>
                </div>
              </div>
            </div>
          )
        }}
      </Carga>
    </>
  )
}
