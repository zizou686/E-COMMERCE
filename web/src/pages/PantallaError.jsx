import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { Boton } from '../components/ui'

const ERRORES = {
  ses: {
    ic: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
    t: 'Tu sesión expiró',
    d: 'Por seguridad cerramos tu sesión tras un tiempo de inactividad. Inicia sesión de nuevo para continuar.',
    c: 'ERR_SESSION_EXPIRED · 401',
  },
  403: {
    ic: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9.5 9.5l5 5M14.5 9.5l-5 5',
    t: 'No tienes permiso para ver esta página',
    d: 'Tu perfil no tiene acceso a esta sección. Si crees que es un error, contacta al administrador.',
    c: 'ERR_FORBIDDEN · 403',
  },
  404: {
    ic: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5M9 9l4 4M13 9l-4 4',
    t: 'Página no encontrada',
    d: 'La página que buscas no existe o fue movida.',
    c: 'ERR_NOT_FOUND · 404',
  },
}

export default function PantallaError({ tipo }) {
  const e = ERRORES[tipo]
  const navigate = useNavigate()
  const { setExpirada } = useAuth()
  const h = useRef(null)
  useEffect(() => h.current?.focus(), [])

  const accion = () => {
    if (tipo === 'ses') {
      setExpirada(false)
      navigate('/login', { replace: true })
    } else navigate('/', { replace: true })
  }

  return (
    <section className="er" role="alertdialog" aria-labelledby="eh">
      <div className="lc" style={{ textAlign: 'center', width: 'min(480px,100%)' }}>
        <span className="av" style={{ width: 72, height: 72, background: 'var(--rbg)', color: 'var(--rt)', marginBottom: 16 }}>
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={e.ic} />
          </svg>
        </span>
        <h1 id="eh" ref={h} tabIndex={-1}>{e.t}</h1>
        <p>{e.d}</p>
        <div className="ac" style={{ justifyContent: 'center' }}>
          <Boton variante="g" onClick={accion}>{tipo === 'ses' ? 'Iniciar sesión' : 'Volver al inicio'}</Boton>
        </div>
        <details style={{ marginTop: 20, textAlign: 'left' }}>
          <summary>Detalles técnicos</summary>
          <p style={{ marginTop: 8 }}>Código: {e.c}<br />Hora: {new Date().toLocaleString('es-MX')}</p>
        </details>
      </div>
    </section>
  )
}

/** Banda amarilla cuando el navegador pierde la conexión. */
export function AvisoSinConexion() {
  const [offline, setOffline] = useState(!navigator.onLine)
  useEffect(() => {
    const on = () => setOffline(false)
    const off = () => setOffline(true)
    addEventListener('online', on)
    addEventListener('offline', off)
    return () => {
      removeEventListener('online', on)
      removeEventListener('offline', off)
    }
  }, [])
  if (!offline) return null
  return <div id="ob" role="status">Sin conexión. Algunas funciones no están disponibles.</div>
}
