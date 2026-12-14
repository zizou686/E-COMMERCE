import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { carrito, categorias, productos, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
import AyudaCliente from '../../components/AyudaCliente'
import { useCarrito } from '../../layouts/ClienteLayout'
import { dinero, imagenSegura } from '../../utils/formato'
import { preferenciasEfectivas } from '../../utils/adaptacion'

const PRECIOS = { '': [null, null], a: [null, 500], b: [500, 1000], c: [1000, null] }
const FILTROS = { edad: 'mi', precio: '', stock: 'd', cat: '' }
export function Tarjeta({ p, intereses, info = 'completa' }) {
  const { setCarrito } = useCarrito()
  const confirmar = useConfirmacionCliente()
  const accion = useAccion()
  const img = imagenSegura(p.imagenes?.[0])
  const paraTi = p.categorias.some((c) => intereses.includes(c.id_categoria))
  const ruta = `/tienda/producto/${encodeURIComponent(p.id_producto)}`
  const [agregado, setAgregado] = useState(false)
  const agregar = async () => {
    if (accion.ocupado || !p.disponible) return
    if (!await confirmar({ titulo: '¿Agregar al carrito?', aceptar: 'Sí, agregar', detalle: <><p>Revisa el producto antes de agregarlo.</p><div className="resumen-confirmacion"><b>{p.nombre}</b><p>Cantidad: 1</p><p>Precio: {dinero(p.precio)}</p></div><p>Podrás cambiar la cantidad o quitarlo después.</p></> })) return
    setAgregado(false)
    const c = await accion.ejecutar(() => carrito.agregar(p.id_producto, 1), 'Agregado al carrito')
    if (c) { setCarrito(c); setAgregado(true) }
  }
  return (
    <article className="pc">
      <Link className="ph" to={ruta} aria-hidden="true" tabIndex={-1} style={{ textDecoration: 'none' }}>
        {img ? <img src={img} alt="" referrerPolicy="no-referrer" loading="lazy" /> : 'Sin imagen'}
      </Link>
      {info === 'completa' && <span className="cat">{(p.categorias[0]?.nombre ?? 'General').toUpperCase()}{paraTi && ' · PARA TI'}</span>}
      <Link className="ln" to={ruta} style={{ textAlign: 'left', fontSize: 15 }}>{p.nombre}</Link>
      {info === 'completa' && <small className="mu" style={{ margin: 0 }}>Vendido por {p.nombre_tienda}</small>}
      <span className="ok2">{p.edad_minima ? `Edad recomendada: ${p.edad_minima}+ años` : 'Para todas las edades'}</span>
      <b style={{ fontSize: 18 }}>{dinero(p.precio)}</b>
      <span className="mu">{p.disponible ? 'Disponible' : 'Agotado'}</span>
      <Boton variante="g" aria-label={`Agregar ${p.nombre} al carrito`} disabled={!p.disponible} aria-disabled={accion.ocupado || !p.disponible} onClick={agregar}>{accion.ocupado ? 'Agregando…' : p.disponible ? 'Agregar al carrito' : 'Agotado'}</Boton>
      {agregado && <small role="status">Agregado. <Link className="lnk" to="/tienda/carrito">Ver carrito</Link></small>}
      {accion.error && <small className="fe" role="alert">{accion.error}</small>}
    </article>
  )
}
export default function Catalogo() {
  const { usuario } = useAuth()
  const [params] = useSearchParams()
  const q = params.get('q') ?? ''
  const [tab, setTab] = useState('para')
  const [f, setF] = useState(FILTROS)
  const prefs = preferenciasEfectivas(usuario)
  const intereses = usuario.intereses.map((c) => c.id_categoria)
  const cats = useApi(() => categorias.listar(), [])
  const lista = useApi(() => {
    if (tab === 'para' && !q && !f.precio && f.edad === 'mi' && f.stock === 'd') return usuarios.recomendaciones(40)
    const [precio_min, precio_max] = PRECIOS[f.precio]
    return productos.listar({ q: q || undefined, id_categoria: tab === 'cat' && f.cat ? f.cat : undefined, precio_min, precio_max, solo_disponibles: f.stock === 'd' ? true : undefined, edad: f.edad === 'mi' && usuario.edad ? usuario.edad : undefined, limit: 60 })
  }, [tab, q, f.precio, f.edad, f.stock, f.cat, usuario.edad])
  const clave = JSON.stringify([tab, q, f, usuario.edad, prefs.productos_por_pagina])
  const [paginacion, setPaginacion] = useState({ clave, pagina: 1 })
  const pagina = paginacion.clave === clave ? paginacion.pagina : 1
  const cambiarPagina = (n) => setPaginacion({ clave, pagina: n })
  const sel = (k, etiqueta, opciones) => <label className="sl">{etiqueta}<select value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>{opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  const limpiar = () => { setF({ ...FILTROS, edad: 't', stock: 't' }); setTab('para') }
  return (
    <div className="cliente-catalogo" data-densidad={prefs.densidad}>
      <h1>Explora la tienda</h1>
      <AyudaCliente titulo="Encuentra lo que necesitas">Escribe el nombre de un producto en Buscar o elige una categoría. Pulsa su nombre para ver los detalles. Puedes cambiar los filtros para ver más opciones.</AyudaCliente>
      <div className="hx" style={{ margin: '16px 0' }}>{[['para', 'Para ti'], ['cat', 'Categorías']].map(([v, t]) => <Boton key={v} variante={tab === v ? 'g' : 't'} aria-pressed={tab === v} onClick={() => setTab(v)}>{t}</Boton>)}</div>
      <p className="sub" role="status" style={{ margin: '0 0 12px' }}>{lista.cargando ? 'Buscando productos…' : lista.datos && `${lista.datos.length} producto${lista.datos.length === 1 ? '' : 's'}${q ? ` para «${q}»` : ''}`}{q && <> · <Link className="lnk" to="/tienda">Quitar búsqueda</Link></>}</p>
      <div className="bnr"><h2 style={{ margin: '0 0 4px', fontSize: 20 }}>Encuentra algo para ti</h2>Mostramos productos según tus preferencias. Puedes explorar todos usando los filtros.</div>
      <div className="fb"><b>Filtrar productos:</b>
        {sel('edad', 'Edad', [['mi', 'Para mi edad'], ['t', 'Todas las edades']])}
        {sel('precio', 'Precio', [['', 'Todos'], ['a', 'Hasta $500'], ['b', '$500 a $1,000'], ['c', 'Más de $1,000']])}
        {sel('stock', 'Disponibilidad', [['d', 'Disponibles'], ['t', 'Todos']])}
        {tab === 'cat' && cats.datos && sel('cat', 'Categoría', [['', 'Todas'], ...cats.datos.map((c) => [String(c.id_categoria), c.nombre])])}
        <Boton onClick={limpiar}>Quitar filtros</Boton>
      </div>
      <Carga estado={lista}>{(prods) => {
        const porPagina = prefs.productos_por_pagina
        const total = Math.max(1, Math.ceil(prods.length / porPagina))
        const actual = Math.min(pagina, total)
        return prods.length ? <><div className="pg" aria-busy={lista.cargando}>{prods.slice((actual - 1) * porPagina, actual * porPagina).map((p) => <Tarjeta key={p.id_producto} p={p} intereses={intereses} info={prefs.info_tarjeta} />)}</div><nav className="cliente-paginacion" aria-label="Páginas del catálogo"><Boton disabled={actual === 1 || lista.cargando} onClick={() => cambiarPagina(actual - 1)}>Anterior</Boton><span role="status">Página {actual} de {total}</span><Boton disabled={actual === total || lista.cargando} onClick={() => cambiarPagina(actual + 1)}>Siguiente</Boton></nav></> : <div className="pn" style={{ minHeight: 0 }}><p>No encontramos productos. Prueba otra palabra o quita los filtros.</p><Boton onClick={limpiar}>Quitar filtros</Boton>{q && <Link className="b t" to="/tienda">Ver catálogo</Link>}</div>
      }}</Carga>
    </div>
  )
}
