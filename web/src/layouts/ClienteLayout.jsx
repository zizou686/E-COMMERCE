import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { carrito as apiCarrito } from '../api/endpoints'
import { useCambioDePantalla, useToast } from '../components/ui'
import { ProveedorConfirmacionCliente } from '../components/ConfirmacionCliente'
import { iniciales, nombreCompleto } from '../utils/formato'
import { preferenciasEfectivas } from '../utils/adaptacion'
import '../comprador.css'

const CarritoContext = createContext(null)
export const useCarrito = () => useContext(CarritoContext)
export function aplicarPreferencias(p = {}) {
  const h = document.documentElement.dataset
  h.fs = p.tamano_letra ?? 'm'
  h.bs = p.botones ?? 'n'
  h.ct = p.contraste ?? 'st'
}
export default function ClienteLayout() {
  const { usuario, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const enCatalogo = pathname.replace(/\/$/, '') === '/tienda'
  const [menu, setMenu] = useState(false)
  const perfil = useRef(null)
  const [carrito, setCarrito] = useState({ items: [], total: 0, advertencias: [] })
  const principal = useRef(null)
  useCambioDePantalla(principal)
  const qUrl = params.get('q') ?? ''
  const [texto, setTexto] = useState(qUrl)
  const [qPrevio, setQPrevio] = useState(qUrl)
  if (qUrl !== qPrevio) { setQPrevio(qUrl); setTexto(qUrl) }
  const recargarCarrito = useCallback(async () => {
    try { setCarrito(await apiCarrito.ver()) } catch { /* Se conserva el comportamiento existente. */ }
  }, [])
  useEffect(() => { recargarCarrito() }, [recargarCarrito])
  useEffect(() => {
    aplicarPreferencias(preferenciasEfectivas(usuario))
    return () => aplicarPreferencias({})
  }, [usuario])
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && menu) { setMenu(false); perfil.current?.focus() } }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [menu])
  useEffect(() => {
    if (!menu) return
    const fuera = (e) => { if (!perfil.current?.contains(e.target) && !document.getElementById('pm')?.contains(e.target)) setMenu(false) }
    document.addEventListener('pointerdown', fuera)
    return () => document.removeEventListener('pointerdown', fuera)
  }, [menu])
  const salir = async () => { await cerrarSesion(); toast('Sesión cerrada'); navigate('/login', { replace: true }) }
  const buscar = (e) => {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? ''
    navigate(q ? `/tienda?q=${encodeURIComponent(q)}` : '/tienda')
  }
  const nombre = nombreCompleto(usuario)
  const unidades = carrito.items.reduce((a, x) => a + x.cantidad, 0)
  const ir = (ruta) => { setMenu(false); navigate(ruta) }
  return (
    <CarritoContext.Provider value={{ carrito, setCarrito, recargarCarrito }}>
      <div className="cli">
        <ProveedorConfirmacionCliente>
          <header id="ch" className="cliente-cabecera">
            <div className="cliente-cabecera-izq">
            <Link className="br2" to="/tienda" onClick={() => setMenu(false)}><span className="lm" style={{ margin: 0, width: 36, height: 36 }}>E</span>Ecommerce</Link>
            <Link className="b t" to="/tienda" aria-current={enCatalogo && !qUrl ? 'page' : undefined} onClick={() => setMenu(false)}>Inicio</Link>
            </div>
            <div className="cliente-cabecera-busqueda">
            {enCatalogo && <form role="search" onSubmit={buscar} className="cliente-busqueda">
              <input className="fi" name="q" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="¿Qué estás buscando?" aria-label="Buscar productos" maxLength={100} style={{ margin: 0, borderRadius: 999 }} />
              <button type="submit" className="b t">Buscar</button>
            </form>}
            </div>
            <div className="cliente-cabecera-der">
            <Link className="b t" to="/tienda/carrito" onClick={() => setMenu(false)}>Carrito <span className="ch in cnt">{unidades}</span></Link>
            <button ref={perfil} type="button" className="pf" aria-expanded={menu} aria-controls="pm" onClick={() => setMenu(!menu)}><i>{iniciales(nombre)}</i>Perfil</button>
            </div>
            <div id="pm" hidden={!menu}>
              <div className="dh" style={{ marginBottom: 8 }}><span className="av">{iniciales(nombre)}</span><div><div className="n">{nombre}</div><small className="mu">{usuario?.correo}</small></div></div>
              <button className="mi" onClick={() => ir('/tienda/pedidos')}>Mis pedidos y compras</button>
              <button className="mi" onClick={() => ir('/tienda/accesibilidad')}>Personalizar mi tienda</button>
              <button className="mi" onClick={() => ir('/tienda/intereses')}>Mis intereses</button>
              <button className="mi" onClick={() => ir('/tienda/direcciones')}>Direcciones de envío</button>
              <button className="mi" style={{ color: 'var(--rt)' }} onClick={salir}>Cerrar sesión</button>
            </div>
          </header>
          <main className="main" ref={principal} onClick={() => setMenu(false)}>
            <Outlet />
          </main>
        </ProveedorConfirmacionCliente>
      </div>
    </CarritoContext.Provider>
  )
}
