import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { carrito, categorias, productos, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, useAccion } from '../../components/ui'
import { useCarrito } from '../../layouts/ClienteLayout'
import { dinero, imagenSegura } from '../../utils/formato'

const PRECIOS = { '': [null, null], a: [null, 500], b: [500, 1000], c: [1000, null] }

export function Tarjeta({ p, intereses }) {
  const { setCarrito } = useCarrito()
  const accion = useAccion()
  const img = imagenSegura(p.imagenes?.[0])
  const paraTi = p.categorias.some((c) => intereses.includes(c.id_categoria))
  const ruta = `/tienda/producto/${encodeURIComponent(p.id_producto)}`
  const agregar = async () => {
    const c = await accion.ejecutar(() => carrito.agregar(p.id_producto, 1), 'Agregado al carrito')
    if (c) setCarrito(c)
  }
  return (
    <div className="pc">
      {/* Enlace duplicado del nombre: se oculta al teclado y al lector para no repetir la misma parada. */}
      <Link className="ph" to={ruta} aria-hidden="true" tabIndex={-1} style={{ textDecoration: 'none' }}>
        {img ? <img src={img} alt="" referrerPolicy="no-referrer" loading="lazy" /> : 'Imagen producto'}
      </Link>
      <span className="cat">
        {(p.categorias[0]?.nombre ?? 'General').toUpperCase()}
        {paraTi && ' · PARA TI'}
      </span>
      <Link className="ln" to={ruta} style={{ textAlign: 'left', fontSize: 15, textDecoration: 'none' }}>{p.nombre}</Link>
      <small className="mu" style={{ margin: 0 }}>{p.nombre_tienda}</small>
      <span className="ok2">{p.edad_minima ? `Edad recomendada: ${p.edad_minima}+ años` : 'Para todas las edades'}</span>
      <b style={{ fontSize: 18 }}>{dinero(p.precio)}</b>
      <Boton variante="g" disabled={!p.disponible || accion.ocupado} onClick={agregar}>{p.disponible ? 'Agregar al carrito' : 'Agotado'}</Boton>
      {accion.error && <small className="fe" role="alert" style={{ margin: 0 }}>{accion.error}</small>}
    </div>
  )
}

export default function Catalogo() {
  const { usuario } = useAuth()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const [tab, setTab] = useState('para')
  const [f, setF] = useState({ edad: 'mi', precio: '', stock: 'd', cat: '' })
  const intereses = usuario.intereses.map((c) => c.id_categoria)
  const cats = useApi(() => categorias.listar(), [])

  const lista = useApi(() => {
    // "Para ti" sin búsqueda ni filtros usa el endpoint de recomendaciones del API.
    if (tab === 'para' && !q && !f.precio && f.edad === 'mi' && f.stock === 'd') return usuarios.recomendaciones(40)
    const [precio_min, precio_max] = PRECIOS[f.precio]
    return productos.listar({
      q: q || undefined,
      id_categoria: tab === 'cat' && f.cat ? f.cat : undefined,
      precio_min,
      precio_max,
      solo_disponibles: f.stock === 'd' ? true : undefined,
      edad: f.edad === 'mi' && usuario.edad ? usuario.edad : undefined,
      limit: 60,
    })
  }, [tab, q, f.precio, f.edad, f.stock, f.cat, usuario.edad])

  const Sel = ({ k, etiqueta, opciones }) => (
    <label className="sl">
      {etiqueta}
      <select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </label>
  )

  return (
    <>
      <h1 className="sr">Catálogo</h1>
      <div className="hx" style={{ marginBottom: 16 }}>
        {[['para', 'Todo (para ti)'], ['cat', 'Categorías']].map(([v, t]) => (
          <Boton key={v} variante={tab === v ? 'g' : 't'} aria-pressed={tab === v} onClick={() => setTab(v)}>{t}</Boton>
        ))}
      </div>
      {/* Región viva: anuncia cuántos productos hay tras buscar o filtrar. */}
      <p className="sub" role="status" style={{ margin: '0 0 12px' }}>
        {!lista.cargando && lista.datos && `${lista.datos.length} producto${lista.datos.length === 1 ? '' : 's'}${q ? ` para «${q}»` : ''}`}
        {q && <> · <Link className="lnk" to="/tienda">Quitar búsqueda</Link></>}
      </p>
      <div className="bnr">
        <h2 style={{ margin: '0 0 4px', fontSize: 20 }}>¡Catálogo adaptativo!</h2>
        Ordenamos los productos según tu edad e intereses.
      </div>
      <div className="fb">
        <b>Filtros:</b>
        {Sel({ k: 'edad', etiqueta: 'Edad', opciones: [['mi', `Para mi edad${usuario.edad ? ` (${usuario.edad} años)` : ''}`], ['t', 'Todas']] })}
        {Sel({ k: 'precio', etiqueta: 'Precio', opciones: [['', 'Todos'], ['a', 'Hasta $500'], ['b', '$500 a $1,000'], ['c', 'Más de $1,000']] })}
        {Sel({ k: 'stock', etiqueta: 'Stock', opciones: [['d', 'Disponible'], ['t', 'Todos']] })}
        {tab === 'cat' && cats.datos && Sel({ k: 'cat', etiqueta: 'Categoría', opciones: [['', 'Todas'], ...cats.datos.map((c) => [String(c.id_categoria), c.nombre])] })}
      </div>
      <Carga estado={lista}>
        {(prods) =>
          prods.length ? (
            <div className="pg">{prods.map((p) => <Tarjeta key={p.id_producto} p={p} intereses={intereses} />)}</div>
          ) : (
            <p className="em">No hay productos con esos filtros.</p>
          )
        }
      </Carga>
    </>
  )
}
