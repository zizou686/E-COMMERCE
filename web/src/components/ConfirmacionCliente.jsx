import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Boton } from './ui'

const Contexto = createContext(null)
export function useConfirmacionCliente(opcional = false) {
  const confirmar = useContext(Contexto)
  if (!confirmar && !opcional) throw new Error('Falta ProveedorConfirmacionCliente')
  return confirmar
}

export function ProveedorConfirmacionCliente({ children }) {
  const [solicitud, setSolicitud] = useState(null)
  const { pathname } = useLocation()
  const rutaAnterior = useRef(pathname)
  const pendiente = useRef(null)
  const dialogo = useRef(null)
  const cancelar = useRef(null)
  const tituloId = useId()
  const detalleId = useId()
  const confirmar = (datos) => new Promise((resolve) => {
    if (pendiente.current) return resolve(false)
    pendiente.current = { resolve, origen: document.activeElement }
    setSolicitud(datos)
  })
  const terminar = (aceptar) => {
    const actual = pendiente.current
    if (!actual) return
    pendiente.current = null
    if (dialogo.current?.open) dialogo.current.close()
    setSolicitud(null)
    if (actual.origen?.isConnected) actual.origen.focus()
    actual.resolve(aceptar)
  }
  useEffect(() => {
    if (solicitud && !dialogo.current.open) {
      dialogo.current.showModal()
      cancelar.current?.focus()
    }
  }, [solicitud])
  useEffect(() => {
    if (rutaAnterior.current !== pathname) {
      rutaAnterior.current = pathname
      terminar(false)
    }
  }, [pathname])
  useEffect(() => () => {
    pendiente.current?.resolve(false)
    pendiente.current = null
  }, [])
  return (
    <Contexto.Provider value={confirmar}>
      {children}
      <dialog ref={dialogo} className="cliente-confirmacion" aria-labelledby={tituloId} aria-describedby={detalleId}
        onCancel={(e) => { e.preventDefault(); terminar(false) }}>
        {solicitud && <div className="mb">
          <h2 id={tituloId}>{solicitud.titulo}</h2>
          <div id={detalleId}>{solicitud.detalle}</div>
          <div className="ac">
            <button ref={cancelar} type="button" className="b t" onClick={() => terminar(false)}>Cancelar</button>
            <Boton variante={solicitud.peligro ? 'r' : 'g'} onClick={() => terminar(true)}>{solicitud.aceptar ?? 'Confirmar'}</Boton>
          </div>
        </div>}
      </dialog>
    </Contexto.Provider>
  )
}
