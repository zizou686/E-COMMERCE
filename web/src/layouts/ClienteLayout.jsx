import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Link, Outlet, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { carrito as apiCarrito } from '../api/endpoints'
import { useCambioDePantalla, useToast } from '../components/ui'
import { iniciales, nombreCompleto } from '../utils/formato'
import { preferenciasEfectivas } from '../utils/adaptacion'

/** Carrito compartido por las pantallas del cliente (el contador del encabezado se actualiza solo). */
const CarritoContext = createContext(null)
export const useCarrito = () => useContext(CarritoContext)

/** Aplica a la página las preferencias de letra, botones y contraste (ver utils/adaptacion.js). */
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
  const [params] = useSearchParams()
  const [menu, setMenu] = useState(false)
  const [carrito, setCarrito] = useState({ items: [], total: 0, advertencias: [] })
  const principal = useRef(null)
  useCambioDePantalla(principal)
  // El texto del buscador se sincroniza con ?q= sin volver a montar el campo (antes se perdía el foco al buscar).
  const qUrl = params.get('q') ?? ''
  const [texto, setTexto] = useState(qUrl)
  const [qPrevio, setQPrevio] = useState(qUrl)
  if (qUrl !== qPrevio) {
    setQPrevio(qUrl)
    setTexto(qUrl)
  }

  const recargarCarrito = useCallback(async () => {
    try {
      setCarrito(await apiCarrito.ver())
    } catch {
      /* el error se muestra en la pantalla del carrito */
    }
  }, [])

  useEffect(() => {
    recargarCarrito()
  }, [recargarCarrito])

  useEffect(() => {
    // Perfil por edad calculado por el API + lo que el comprador eligió a mano.
    aplicarPreferencias(preferenciasEfectivas(usuario))
    return () => aplicarPreferencias({})
  }, [usuario])

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && setMenu(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [])

  const salir = async () => {
    await cerrarSesion()
    toast('Sesión cerrada')
    navigate('/login', { replace: true })
  }

  const buscar = (e) => {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? ''
    navigate(q ? `/tienda?q=${encodeURIComponent(q)}` : '/tienda')
  }

  const nombre = nombreCompleto(usuario)
  const unidades = carrito.items.reduce((a, x) => a + x.cantidad, 0)
  const ir = (ruta) => {
    setMenu(false)
    navigate(ruta)
  }

  return (
    <CarritoContext.Provider value={{ carrito, setCarrito, recargarCarrito }}>
      <div className="cli">
        <header id="ch">
          <Link className="br2" to="/tienda" style={{ textDecoration: 'none' }}>
            <span className="lm" style={{ margin: 0, width: 36, height: 36 }}>E</span>Ecommerce
          </Link>
          <form role="search" onSubmit={buscar} style={{ flex: 1, maxWidth: 520, minWidth: 160 }}>
            <input
              className="fi" name="q" type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
              placeholder="Buscar productos por nombre o categoría" aria-label="Buscar productos" maxLength={100}
              style={{ margin: 0, borderRadius: 999 }}
            />
          </form>
          <Link className="b t" to="/tienda/carrito" style={{ textDecoration: 'none' }}>
            Carrito <span className="ch in cnt">{unidades}</span>
          </Link>
          <button type="button" className="pf" aria-haspopup="true" aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <i>{iniciales(nombre)}</i>Perfil
          </button>
          {menu && (
            <div id="pm">
              <div className="dh" style={{ marginBottom: 8 }}>
                <span className="av">{iniciales(nombre)}</span>
                <div>
                  <div className="n">{nombre}</div>
                  <small className="mu">{usuario?.correo}</small>
                </div>
              </div>
              <button className="mi" onClick={() => ir('/tienda/pedidos')}>Mis pedidos y compras</button>
              <button className="mi" onClick={() => ir('/tienda/accesibilidad')}>Ajustes de accesibilidad</button>
              <button className="mi" onClick={() => ir('/tienda/intereses')}>Mis intereses</button>
              <button className="mi" onClick={() => ir('/tienda/direcciones')}>Direcciones de envío</button>
              <button className="mi" style={{ color: 'var(--rt)' }} onClick={salir}>Cerrar sesión</button>
            </div>
          )}
        </header>
        <main className="main" ref={principal} onClick={() => setMenu(false)}>
          <Outlet />
        </main>
      </div>
    </CarritoContext.Provider>
  )
}
