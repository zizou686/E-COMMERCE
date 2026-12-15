import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { vendedores } from '../api/endpoints'
import { Campo } from '../components/ui'
import { CampoContrasena } from './Acceso'

const INICIAL = { nombre: '', apellidos: '', correo: '', edad: '', nombre_tienda: '', descripcion: '', contrasena: '', confirmar: '' }
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const ETIQUETAS = { nombre: 'Nombre', apellidos: 'Apellidos', correo: 'Correo', edad: 'Edad', nombre_tienda: 'Nombre de la tienda', descripcion: 'Descripción', contrasena: 'Contraseña' }

function validar(f) {
  const errores = {}
  for (const k of ['nombre', 'apellidos', 'nombre_tienda', 'descripcion']) {
    if (!f[k].trim()) errores[k] = 'Completa este campo.'
  }
  if (!CORREO.test(f.correo.trim())) errores.correo = 'Escribe un correo válido.'
  if (!f.edad || !Number.isInteger(Number(f.edad)) || Number(f.edad) < 18 || Number(f.edad) > 120) errores.edad = 'Debes indicar una edad entre 18 y 120 años.'
  if (f.contrasena.length < 8 || f.contrasena.length > 128) errores.contrasena = 'Usa entre 8 y 128 caracteres.'
  if (!f.confirmar || f.contrasena !== f.confirmar) errores.confirmar = 'Las contraseñas deben coincidir.'
  return errores
}

export default function RegistroVendedor() {
  const [f, setF] = useState(INICIAL)
  const [errores, setErrores] = useState({})
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [enviada, setEnviada] = useState(false)
  const bloqueo = useRef(false)
  const titulo = useRef(null)
  const cambiar = k => e => {
    setF(prev => ({ ...prev, [k]: e.target.value }))
    setErrores(prev => ({ ...prev, [k]: undefined, ...(k === 'contrasena' ? { confirmar: undefined } : {}) }))
    setMensaje('')
  }
  const campo = k => ({ value: f[k], onChange: cambiar(k), error: errores[k] })
  useEffect(() => {
    document.title = `${enviada ? 'Solicitud enviada' : 'Crear cuenta de vendedor'} · E-COMERCE`
    titulo.current?.focus()
  }, [enviada])

  async function enviar(e) {
    e.preventDefault()
    if (bloqueo.current) return
    const invalidos = validar(f)
    setErrores(invalidos)
    setMensaje('')
    if (Object.keys(invalidos).length) {
      setMensaje('Revisa los campos señalados antes de enviar tu solicitud.')
      document.getElementById(`sv-${Object.keys(invalidos)[0]}`)?.focus()
      return
    }
    bloqueo.current = true
    setEnviando(true)
    try {
      await vendedores.solicitar({ nombre: f.nombre.trim(), apellidos: f.apellidos.trim(), correo: f.correo.trim(),
        edad: Number(f.edad), nombre_tienda: f.nombre_tienda.trim(), descripcion: f.descripcion.trim(), contrasena: f.contrasena })
      setF(INICIAL)
      setEnviada(true)
    } catch (e) {
      if (e.status === 409) {
        setErrores({ correo: 'Este correo ya está registrado. Si ya enviaste una solicitud, consulta su estado al ingresar.' })
        document.getElementById('sv-correo')?.focus()
      } else if (e.status === 422) {
        const campos = {}
        for (const error of e.errores ?? []) {
          const k = String(error.campo).replace(/^body\./, '')
          if (ETIQUETAS[k]) campos[k] = `Revisa el campo ${ETIQUETAS[k].toLowerCase()}.`
        }
        setErrores(campos)
        setMensaje('Revisa los datos de tu solicitud.')
      } else {
        setMensaje('No pudimos enviar la solicitud. Comprueba tu conexión e inténtalo de nuevo.')
      }
    } finally {
      bloqueo.current = false
      setEnviando(false)
    }
  }

  if (enviada) return <main className="lg"><section className="lc solicitud-enviada">
    <div className="lm" aria-hidden="true">E</div>
    <h1 ref={titulo} tabIndex={-1}>¡Solicitud enviada!</h1>
    <p>Tu solicitud ha sido enviada al administrador. Podrás ingresar cuando el administrador autorice tu cuenta como vendedor.</p>
    <div className="solicitud-estado" role="status"><strong>Pendiente de autorización</strong><span>Vuelve al portal de vendedores para consultar tu solicitud al iniciar sesión.</span></div>
    <div className="acceso-enlaces"><Link className="b g w" to="/login-vendedor" replace>Volver al portal de vendedores</Link><Link className="b t w" to="/login">Volver al acceso principal</Link></div>
  </section></main>

  return <main className="lg"><form className="lc solicitud-vendedor" onSubmit={enviar} noValidate>
    <div className="lm" aria-hidden="true">E</div>
    <h1 ref={titulo} tabIndex={-1}>Crea tu cuenta de vendedor</h1>
    <p>Cuéntanos sobre ti y tu tienda. El administrador revisará tu solicitud antes de que puedas comenzar a vender. Todos los campos son obligatorios.</p>
    <fieldset disabled={enviando}>
      <legend>Datos personales</legend>
      <div className="solicitud-grid">
        <Campo etiqueta="Nombre" id="sv-nombre" autoComplete="given-name" maxLength={100} obligatorio {...campo('nombre')}/>
        <Campo etiqueta="Apellidos" id="sv-apellidos" autoComplete="family-name" maxLength={100} obligatorio {...campo('apellidos')}/>
      </div>
      <div className="solicitud-grid">
        <Campo etiqueta="Correo electrónico" id="sv-correo" type="email" autoComplete="email" maxLength={150} obligatorio {...campo('correo')}/>
        <Campo etiqueta="Edad" id="sv-edad" type="number" min={18} max={120} step={1} obligatorio {...campo('edad')}/>
      </div>
      <div className="solicitud-grid">
        {['contrasena','confirmar'].map(k => <div className="fg" key={k}>
          <label htmlFor={`sv-${k}`}>{k === 'contrasena' ? 'Contraseña (mínimo 8 caracteres)' : 'Confirmar contraseña'}</label>
          <CampoContrasena id={`sv-${k}`} autoComplete="new-password" value={f[k]} onChange={cambiar(k)} aria-invalid={!!errores[k]} aria-describedby={errores[k] ? `sv-${k}-e` : undefined}/>
          {errores[k] && <p className="fe ce" id={`sv-${k}-e`}>{errores[k]}</p>}
        </div>)}
      </div>
    </fieldset>
    <fieldset disabled={enviando}>
      <legend>Información de tu tienda</legend>
      <Campo etiqueta="Nombre de la tienda" id="sv-nombre_tienda" maxLength={120} autoComplete="organization" obligatorio {...campo('nombre_tienda')}/>
      <Campo etiqueta="¿Qué productos quieres vender?" id="sv-descripcion" error={errores.descripcion} obligatorio>
        <textarea className="ta" id="sv-descripcion" rows={3} maxLength={1000} required value={f.descripcion} onChange={cambiar('descripcion')} aria-invalid={!!errores.descripcion} aria-describedby={errores.descripcion ? 'sv-descripcion-e' : undefined}/>
      </Campo>
    </fieldset>
    <p className="le" role="alert">{mensaje}</p>
    <button className="b g w" type="submit" disabled={enviando}>{enviando ? 'Enviando solicitud…' : 'Enviar solicitud al administrador'}</button>
    <div className="acceso-enlaces"><Link className="b t w" to="/login-vendedor">Volver al inicio de sesión</Link></div>
  </form></main>
}
