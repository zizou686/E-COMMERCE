import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { useRef } from 'react'
import { useCambioDePantalla, useToast } from '../components/ui'
import ConfirmacionPanel, { useConfirmacionPanel } from '../components/ConfirmacionPanel'
import '../panel-final.css'
function Contenido({ titulo, grupos }) {
  const { usuario, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const principal = useRef(null)
  const confirmar = useConfirmacionPanel()
  useCambioDePantalla(principal)
  const salir = async () => {
    if (!await confirmar({titulo:'¿Cerrar sesión?', detalle:'Podrás entrar de nuevo con tu cuenta.', aceptar:'Cerrar sesión'})) return
    await cerrarSesion()
    toast('Sesión cerrada')
    navigate('/login', { replace: true })
  }
  return <>
    <header className="top"><span>{titulo}</span><span className="ch in" style={{marginLeft:'auto'}}>{usuario?.vendedor?.nombre_tienda ?? usuario?.nombre}</span></header>
    <div className="row"><nav className="side" aria-label="Principal">
      {grupos.map(([g,enlaces],i)=><div key={g||i} style={{display:'contents'}}>{g?<h6>{g}</h6>:<hr className="hr"/>}{enlaces.map(([texto,ruta])=><NavLink key={ruta} to={ruta} end={ruta.split('/').length<=2} className={({isActive})=>`nv${isActive?' on':''}`}>{ruta==='/vendedor/configuracion'?'Direcciones':texto}</NavLink>)}</div>)}
      <button type="button" className="nv ex" onClick={salir}>Cerrar sesión</button></nav><main className="main" id="m" ref={principal}><Outlet/></main></div>
  </>
}
export default function PanelLayout(props) { return <ConfirmacionPanel><Contenido {...props}/></ConfirmacionPanel> }
