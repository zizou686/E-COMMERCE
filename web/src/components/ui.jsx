/**
 * Componentes visuales reutilizables (equivalentes a los helpers hd/pn/tt/bt del prototipo HTML).
 * React escapa automáticamente todo el texto que se muestra: no usamos dangerouslySetInnerHTML en ningún lado,
 * así que un nombre de producto como "<script>…" se muestra como texto y no se ejecuta (protección XSS).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { colorEstado, textoEstado } from '../utils/formato'
import { mensajeDeError } from '../api/cliente'

export const Chip = ({ estado, tipo, children }) => (
  <span className={`ch ${tipo ?? colorEstado(estado)}`}>{children ?? textoEstado(estado)}</span>
)

export const Encabezado = ({ titulo, children, subtitulo }) => (
  <>
    <div className="hd">
      <h1 tabIndex={-1}>{titulo}</h1>
      {children && <div className="hx">{children}</div>}
    </div>
    {subtitulo && <p className="sub">{subtitulo}</p>}
  </>
)

export const Panel = ({ children, style, className = '' }) => (
  <div className={`pn ${className}`} style={style}>
    {children}
  </div>
)

/** columnas: [{ titulo, celda: (fila) => contenido }]; alClic opcional para filas navegables */
export function Tabla({ columnas, filas, clave, alClic, vacio = 'Sin registros.' }) {
  return (
    <>
      <table>
        <thead>
          <tr>{columnas.map((c) => <th key={c.titulo} scope="col">{c.oculto ? <span className="sr">{c.titulo}</span> : c.titulo}</th>)}</tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={clave(f)} className={alClic ? 'clic' : undefined} onClick={alClic ? () => alClic(f) : undefined}>
              {columnas.map((c) => <td key={c.titulo}>{c.celda(f)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {!filas.length && <p className="em">{vacio}</p>}
    </>
  )
}

export const Boton = ({ variante = 't', className = '', ...props }) => (
  <button type="button" className={`b ${variante} ${className}`} {...props} />
)

/** Envuelve una carga del API: muestra "Cargando…", el error con botón Reintentar, o el contenido. */
export function Carga({ estado, children }) {
  if (estado.cargando && !estado.datos) return <p className="em" role="status">Cargando…</p>
  if (estado.error)
    return (
      <div className="bn" role="alert">
        <b>No se pudo cargar la información.</b> {mensajeDeError(estado.error)}{' '}
        <Boton onClick={estado.recargar}>Reintentar</Boton>
      </div>
    )
  return children(estado.datos)
}

/** Diálogo modal accesible (usa <dialog> nativo: atrapa el foco y se cierra con Escape). */
export function Modal({ abierto, alCerrar, titulo, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (abierto && !d.open) d.showModal()
    if (!abierto && d.open) d.close()
  }, [abierto])
  return (
    <dialog ref={ref} aria-labelledby="mh" onClose={alCerrar} onClick={(e) => e.target === ref.current && alCerrar()}>
      {abierto && (
        <div className="mb">
          <h2 id="mh">{titulo}</h2>
          {children}
        </div>
      )}
    </dialog>
  )
}

export const Avatar = ({ texto }) => (
  <span className="av" aria-hidden="true">
    {texto || (
      <svg width="16" height="19" viewBox="0 0 22 26">
        <circle cx="11" cy="8" r="6" fill="currentColor" />
        <path d="M0 26c0-8 5-11 11-11s11 3 11 11z" fill="currentColor" />
      </svg>
    )}
  </span>
)

export const Check = (props) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" {...props}>
    <path d="M5 12l5 5 9-10" />
  </svg>
)

/** Campo de formulario. `obligatorio` añade el asterisco y `required`; `error` muestra el mensaje junto al campo
 *  y lo asocia con aria-invalid + aria-describedby (el lector de pantalla lo lee al enfocar el campo). */
export const atributosError = (id, error) => (error ? { 'aria-invalid': true, 'aria-describedby': `${id}-e` } : {})
export function Campo({ etiqueta, id, children, obligatorio, error, ...props }) {
  return (
    <div className="fg">
      <label htmlFor={id}>
        {etiqueta}
        {obligatorio && <span aria-hidden="true" className="ob"> *</span>}
      </label>
      {children ?? <input className="fi" id={id} required={obligatorio} {...atributosError(id, error)} {...props} />}
      {error && <p className="fe ce" id={`${id}-e`}>{error}</p>}
    </div>
  )
}

/**
 * Al cambiar de pantalla dentro de la SPA: pone el título de la pestaña con el <h1> de la pantalla
 * y mueve el foco a ese <h1>, para que teclado y lector de pantalla sepan que la página cambió.
 * Solo reacciona al cambio de ruta (no a ?q=), así buscar no saca el foco del buscador.
 */
export function useCambioDePantalla(contenedor) {
  const { pathname } = useLocation()
  useEffect(() => {
    let intentos = 0
    const t = setInterval(() => {
      const h1 = contenedor.current?.querySelector('h1')
      if (h1 && h1.textContent.trim()) {
        document.title = `${h1.textContent.trim()} · E-COMERCE`
        if (!h1.hasAttribute('tabindex')) h1.setAttribute('tabindex', '-1')
        if (!contenedor.current.contains(document.activeElement) || document.activeElement === document.body) h1.focus()
        clearInterval(t)
      } else if (++intentos > 30) clearInterval(t)
    }, 100)
    return () => clearInterval(t)
  }, [pathname, contenedor])
}

/* ---------- Avisos flotantes (toast) ---------- */
const ToastContext = createContext(() => {})
export function ToastProvider({ children }) {
  const [msg, setMsg] = useState('')
  const t = useRef()
  const mostrar = useCallback((m) => {
    setMsg(m)
    clearTimeout(t.current)
    t.current = setTimeout(() => setMsg(''), 2600)
  }, [])
  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      <div id="t" className={msg ? 'on' : ''} role="status" aria-live="polite">
        {msg}
      </div>
    </ToastContext.Provider>
  )
}
export const useToast = () => useContext(ToastContext)

/**
 * Ejecuta una acción que modifica datos (botón Guardar, Aprobar...):
 * evita dobles clics, muestra el error del API y un aviso de éxito.
 */
export function useAccion() {
  const toast = useToast()
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const ejecutar = async (fn, exito) => {
    if (ocupado) return false
    setOcupado(true)
    setError('')
    try {
      const r = await fn()
      if (exito) toast(exito)
      return r ?? true
    } catch (e) {
      setError(mensajeDeError(e))
      return false
    } finally {
      setOcupado(false)
    }
  }
  return { ejecutar, ocupado, error, setError }
}
