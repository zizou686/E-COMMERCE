import { Navigate, Route, Routes } from 'react-router-dom'
import { ROL, useAuth } from './auth/AuthContext'
import PanelLayout from './layouts/PanelLayout'
import ClienteLayout from './layouts/ClienteLayout'
import { Login, Registro } from './pages/Acceso'
import RegistroVendedor from './pages/RegistroVendedor'
import './acceso-vendedor.css'
import PantallaError, { AvisoSinConexion } from './pages/PantallaError'

import AdminInicio from './pages/admin/Inicio'
import AdminPedidos from './pages/admin/Pedidos'
import AdminProductos from './pages/admin/Productos'
import AdminIncidencias from './pages/admin/Incidencias'
import AdminClientes from './pages/admin/Clientes'
import AdminVendedores from './pages/admin/Vendedores'

import VPanel from './pages/vendedor/Panel'
import VProductos from './pages/vendedor/Productos'
import VProductoNuevo from './pages/vendedor/ProductoNuevo'
import VInventario from './pages/vendedor/Inventario'
import VPedidos from './pages/vendedor/Pedidos'
import VPedidoDetalle from './pages/vendedor/PedidoDetalle'
import VVentas from './pages/vendedor/Ventas'

import Catalogo from './pages/cliente/Catalogo'
import ProductoDetalle from './pages/cliente/ProductoDetalle'
import Carrito from './pages/cliente/Carrito'
import Pago from './pages/cliente/Pago'
import MisPedidos from './pages/cliente/MisPedidos'
import Seguimiento from './pages/cliente/Seguimiento'
import Accesibilidad from './pages/cliente/Accesibilidad'
import Intereses from './pages/cliente/Intereses'
import Direcciones from './pages/cliente/Direcciones'

export const INICIO_POR_ROL = { [ROL.ADMIN]: '/admin', [ROL.VENDEDOR]: '/vendedor', [ROL.COMPRADOR]: '/tienda' }

const NAV_ADMIN = [
  ['General', [['Inicio', '/admin']]],
  ['Operación', [['Pedidos', '/admin/pedidos'], ['Productos', '/admin/productos'], ['Incidencias', '/admin/incidencias']]],
  ['Usuarios', [['Clientes', '/admin/clientes'], ['Vendedores', '/admin/vendedores']]],
]
const NAV_VENDEDOR = [
  ['', [['Panel principal', '/vendedor']]],
  ['', [['Productos', '/vendedor/productos'], ['Inventario', '/vendedor/inventario'], ['Pedidos', '/vendedor/pedidos'], ['Ventas y estadísticas', '/vendedor/ventas'], ['Configuración', '/vendedor/configuracion']]],
]

/** Solo deja pasar al rol indicado. Es una comodidad visual: el API vuelve a validar el rol en cada petición. */
function SoloRol({ rol, children }) {
  const { usuario, rol: actual, cargando } = useAuth()
  if (cargando) return <p className="em" role="status">Cargando…</p>
  if (!usuario) return <Navigate to={rol === ROL.VENDEDOR ? "/login-vendedor" : "/login"} replace />
  if (actual !== rol) return <PantallaError tipo="403" />
  return children
}

export default function App() {
  const { usuario, rol, cargando, expirada } = useAuth()
  if (cargando) return <p className="em" role="status">Cargando…</p>

  return (
    <>
      <AvisoSinConexion />
      {expirada && <PantallaError tipo="ses" />}
      <Routes>
        <Route path="/" element={<Navigate to={usuario ? INICIO_POR_ROL[rol] ?? '/login' : '/login'} replace />} />
        <Route path="/login" element={usuario ? <Navigate to={INICIO_POR_ROL[rol] ?? '/'} replace /> : <Login />} />
        <Route path="/login-vendedor" element={usuario ? <Navigate to={INICIO_POR_ROL[rol] ?? '/'} replace /> : <Login key="vendedor" vendedor />} />
        <Route path="/registro-vendedor" element={usuario ? <Navigate to={INICIO_POR_ROL[rol] ?? '/'} replace /> : <RegistroVendedor />} />
        {/* Al registrarse, la sesión se abre aquí mismo: el comprador nuevo (sin intereses) va a la configuración inicial. */}
        <Route path="/registro" element={usuario ? <Navigate to={rol === ROL.COMPRADOR && !usuario.intereses?.length ? '/tienda/accesibilidad?bienvenida=1' : '/'} replace /> : <Registro />} />

        <Route path="/admin" element={<SoloRol rol={ROL.ADMIN}><PanelLayout titulo="E-COMERCE Administrador" grupos={NAV_ADMIN} /></SoloRol>}>
          <Route index element={<AdminInicio />} />
          <Route path="pedidos" element={<AdminPedidos />} />
          <Route path="productos" element={<AdminProductos />} />
          <Route path="incidencias" element={<AdminIncidencias />} />
          <Route path="clientes" element={<AdminClientes />} />
          <Route path="vendedores" element={<AdminVendedores />} />
        </Route>

        <Route path="/vendedor" element={<SoloRol rol={ROL.VENDEDOR}><PanelLayout titulo="Panel del vendedor" grupos={NAV_VENDEDOR} /></SoloRol>}>
          <Route index element={<VPanel />} />
          <Route path="productos" element={<VProductos />} />
          <Route path="productos/nuevo" element={<VProductoNuevo />} />
          <Route path="inventario" element={<VInventario />} />
          <Route path="pedidos" element={<VPedidos />} />
          <Route path="pedidos/:idPedido" element={<VPedidoDetalle />} />
          <Route path="ventas" element={<VVentas />} />
          <Route path="configuracion" element={<Direcciones titulo="Configuración" subtitulo="Dirección de origen desde donde envías tus pedidos (necesaria para registrar envíos)." />} />
        </Route>

        <Route path="/tienda" element={<SoloRol rol={ROL.COMPRADOR}><ClienteLayout /></SoloRol>}>
          <Route index element={<Catalogo />} />
          <Route path="producto/:idProducto" element={<ProductoDetalle />} />
          <Route path="carrito" element={<Carrito />} />
          <Route path="pago" element={<Pago />} />
          <Route path="pedidos" element={<MisPedidos />} />
          <Route path="pedidos/:idPedido" element={<Seguimiento />} />
          <Route path="accesibilidad" element={<Accesibilidad />} />
          <Route path="intereses" element={<Intereses />} />
          <Route path="direcciones" element={<Direcciones />} />
        </Route>

        <Route path="*" element={<PantallaError tipo="404" />} />
      </Routes>
    </>
  )
}
