/**
 * Componentes visuales reutilizables (equivalentes a los helpers hd/pn/tt/bt del prototipo HTML).
 * React escapa automáticamente todo el texto que se muestra: no usamos dangerouslySetInnerHTML en ningún lado,
 * así que un nombre de producto como "<script>…" se muestra como texto y no se ejecuta (protección XSS).
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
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
          <tr>{columnas.map((c) => <th key={c.titulo} scope="col">{c.titulo}</th>)}</tr>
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

export function Campo({ etiqueta, id, children, ...props }) {
  return (
    <div className="fg">
      <label htmlFor={id}>{etiqueta}</label>
      {children ?? <input className="fi" id={id} {...props} />}
    </div>
  )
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
