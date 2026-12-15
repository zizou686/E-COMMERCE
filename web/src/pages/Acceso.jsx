import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { usuarios } from '../api/endpoints'
import { mensajeDeError } from '../api/cliente'
import { useToast } from '../components/ui'

const CORREO_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function CampoContrasena({ id, autoComplete, value, onChange, ...extra }) {
  const [ver, setVer] = useState(false)
  return (
    <div className="pw">
      <input className="fi" id={id} type={ver ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} maxLength={128} required {...extra} />
      <button type="button" className="b t" aria-controls={id} onClick={() => setVer(!ver)}>
        {ver ? 'Ocultar' : 'Mostrar'}<span className="sr"> contraseña</span>
      </button>
    </div>
  )
}

export function Login({ vendedor = false }) {
  const { iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [correo, setCorreo] = useState('')
  const [contrasena, setContrasena] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  useEffect(() => { document.title = `${vendedor ? 'Portal de vendedores' : 'Iniciar sesión'} · E-COMERCE` }, [vendedor])
  const invalido = error ? { 'aria-invalid': true, 'aria-describedby': 'le-login' } : {}

  const enviar = async (e) => {
    e.preventDefault()
    if (!correo.trim() || !contrasena) return setError('Escribe tu correo y contraseña.')
    if (!CORREO_RE.test(correo.trim())) return setError('Escribe un correo válido.')
    setEnviando(true)
    try {
      const u = await iniciarSesion(correo.trim(), contrasena, vendedor ? 'VENDEDOR' : undefined)
      toast('Bienvenido, ' + u.nombre)
      navigate('/', { replace: true })
    } catch (err) {
      // Mensaje genérico en 401: no revelamos si el correo existe o no.
      setError(err.status === 401 ? 'Correo o contraseña incorrectos.' : mensajeDeError(err))
      setContrasena('')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="lg">
      <form className="lc" onSubmit={enviar} noValidate onInput={() => setError('')}>
        <div className="lm" aria-hidden="true">E</div>
        <h1>{vendedor ? 'Portal de vendedores' : 'Iniciar sesión'}</h1>
        <p>{vendedor ? 'Ingresa con tu cuenta autorizada o solicita una cuenta para tu tienda.' : 'Escribe tu correo y contraseña. Si no tienes cuenta de comprador, puedes crear una.'}</p>
        <label htmlFor="u">Correo</label>
        <input className="fi" id="u" type="email" autoComplete="username" autoFocus value={correo} onChange={(e) => setCorreo(e.target.value)} maxLength={150} required {...invalido} />
        <label htmlFor="p">Contraseña</label>
        <CampoContrasena id="p" autoComplete="current-password" value={contrasena} onChange={(e) => setContrasena(e.target.value)} {...invalido} />
        <p className="le" id="le-login" role="alert">{error}</p>
        <button className="b g w" type="submit" disabled={enviando}>
          {enviando ? 'Entrando…' : 'Iniciar sesión'}
        </button>
        <div className="acceso-enlaces">
          <Link className="b t w" to={vendedor ? '/registro-vendedor' : '/registro'}>
            {vendedor ? 'Crear cuenta de vendedor' : 'Crear cuenta de cliente'}
          </Link>
          <Link className="b t w" to={vendedor ? '/login' : '/login-vendedor'}>
            {vendedor ? 'Volver al acceso principal' : 'Ingresar como vendedor'}
          </Link>
        </div>
      </form>
    </main>
  )
}

export function Registro() {
  const { iniciarSesion } = useAuth()
  const navigate = useNavigate()
  const [f, setF] = useState({ nombre: '', apellidos: '', correo: '', edad: '', contrasena: '', confirmar: '' })
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const cambiar = (k) => (e) => setF({ ...f, [k]: e.target.value })
  useEffect(() => { document.title = 'Crear cuenta · E-COMERCE' }, [])

  const enviar = async (e) => {
    e.preventDefault()
    const edad = parseInt(f.edad, 10)
    if (!f.nombre.trim() || !f.correo.trim() || !f.contrasena || !f.edad) return setError('Completa todos los campos obligatorios.')
    if (!CORREO_RE.test(f.correo.trim())) return setError('Escribe un correo válido.')
    if (!(edad >= 1 && edad <= 120)) return setError('Escribe una edad entre 1 y 120.')
    if (f.contrasena.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.')
    if (f.contrasena !== f.confirmar) return setError('Las contraseñas no coinciden.')
    setEnviando(true)
    try {
      await usuarios.registrar({
        nombre: f.nombre.trim(),
        apellidos: f.apellidos.trim() || null,
        correo: f.correo.trim(),
        contrasena: f.contrasena,
        edad,
      })
      await iniciarSesion(f.correo.trim(), f.contrasena)
      navigate('/tienda/accesibilidad?bienvenida=1', { replace: true })
    } catch (err) {
      setError(mensajeDeError(err))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <main className="lg">
      <form className="lc" onSubmit={enviar} noValidate onInput={() => setError('')}>
        <div className="lm" aria-hidden="true">E</div>
        <h1>Crear cuenta</h1>
        <p>Crea tu cuenta. Los campos con asterisco son obligatorios; la contraseña debe tener al menos ocho caracteres.</p>
        <label htmlFor="rn">Nombre *</label>
        <input className="fi" id="rn" autoComplete="given-name" value={f.nombre} onChange={cambiar('nombre')} maxLength={100} required />
        <label htmlFor="ra">Apellidos</label>
        <input className="fi" id="ra" autoComplete="family-name" value={f.apellidos} onChange={cambiar('apellidos')} maxLength={100} />
        <label htmlFor="re">Correo *</label>
        <input className="fi" id="re" type="email" autoComplete="email" value={f.correo} onChange={cambiar('correo')} maxLength={150} required />
        <label htmlFor="red">Edad * <small className="mu" style={{ display: 'inline' }}>(adaptamos la interfaz y el catálogo)</small></label>
        <input className="fi" id="red" type="number" min="1" max="120" value={f.edad} onChange={cambiar('edad')} style={{ maxWidth: 160 }} required />
        <label htmlFor="rp">Contraseña * <small className="mu" style={{ display: 'inline' }}>(mínimo 8 caracteres)</small></label>
        <CampoContrasena id="rp" autoComplete="new-password" value={f.contrasena} onChange={cambiar('contrasena')} />
        <label htmlFor="rc">Confirmar contraseña *</label>
        <input className="fi" id="rc" type="password" autoComplete="new-password" value={f.confirmar} onChange={cambiar('confirmar')} maxLength={128} required />
        <p className="le" role="alert">{error}</p>
        <button className="b g w" type="submit" disabled={enviando}>
          {enviando ? 'Creando cuenta…' : 'Continuar'}
        </button>
        <Link className="b t w" to="/login" style={{ marginTop: 10, display: 'block', textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}>
          Ya tengo cuenta
        </Link>
      </form>
    </main>
  )
}
