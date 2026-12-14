import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { colorEstado, textoEstado } from '../utils/formato'
import { mensajeDeError } from '../api/cliente'
import { ContextoConfirmacionPanel } from './contextoPanel'

export const Chip = ({estado,tipo,children}) => <span className={`ch ${tipo ?? colorEstado(estado)}`}>{children ?? textoEstado(estado)}</span>
export const Encabezado = ({titulo,children,subtitulo}) => <><div className="hd"><h1 tabIndex={-1}>{titulo}</h1>{children && <div className="hx">{children}</div>}</div>{subtitulo && <p className="sub">{subtitulo}</p>}</>
export const Panel = ({children,style,className=''}) => <div className={`pn ${className}`} style={style}>{children}</div>
export function Tabla({columnas,filas,clave,alClic,vacio='Sin registros.'}) {
  return <><table><thead><tr>{columnas.map(c=><th key={c.titulo} scope="col">{c.oculto?<span className="sr">{c.titulo}</span>:c.titulo}</th>)}</tr></thead><tbody>{filas.map(f=><tr key={clave(f)} className={alClic?'clic':undefined} onClick={alClic?()=>alClic(f):undefined}>{columnas.map(c=><td key={c.titulo}>{c.celda(f)}</td>)}</tr>)}</tbody></table>{!filas.length&&<p className="em">{vacio}</p>}</>
}
export const Boton = ({variante='t',className='',...props}) => <button type="button" className={`b ${variante} ${className}`} {...props}/>
function errorVisible(error) {
  if (error?.codigo === 'red' || error?.codigo === 'tiempo') return mensajeDeError(error)
  if (error?.status === 502) return 'No se pudo comunicar con el servicio de entregas. Comprueba que esté abierto y actualiza el pedido antes de reintentar.'
  if (error?.status >= 500) return 'No pudimos completar la operación. Actualiza la información antes de intentarlo de nuevo.'
  const texto = mensajeDeError(error)
  if (/localhost|127\.0\.0\.1|traceback|https?:\/\/|connection refused|sqlalchemy/i.test(texto)) return 'No pudimos completar la operación. Comprueba la conexión y vuelve a intentarlo.'
  return texto
}
export function Carga({estado,children}) {
  if (estado.cargando&&!estado.datos) return <p className="em" role="status">Cargando…</p>
  if (estado.error) return <div className="bn" role="alert"><b>No se pudo cargar la información.</b> {errorVisible(estado.error)} <Boton onClick={estado.recargar}>Reintentar</Boton></div>
  return children(estado.datos)
}
export function Modal({abierto,alCerrar,titulo,children}) {
  const ref=useRef(null), tituloId=useId()
  const cierre=useRef(alCerrar); cierre.current=alCerrar
  useEffect(()=>{const d=ref.current;if(!d)return;if(abierto&&!d.open)d.showModal();if(!abierto&&d.open)d.close()},[abierto])
  return <dialog ref={ref} aria-labelledby={tituloId} onCancel={e=>{e.preventDefault();cierre.current()}} onClick={e=>{if(e.target===ref.current)cierre.current()}}>{abierto&&<div className="mb"><h2 id={tituloId}>{titulo}</h2>{children}</div>}</dialog>
}
export const Avatar=({texto})=><span className="av" aria-hidden="true">{texto||<svg width="16" height="19" viewBox="0 0 22 26"><circle cx="11" cy="8" r="6" fill="currentColor"/><path d="M0 26c0-8 5-11 11-11s11 3 11 11z" fill="currentColor"/></svg>}</span>
export const Check=props=><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true" {...props}><path d="M5 12l5 5 9-10"/></svg>
export const atributosError=(id,error)=>error?{'aria-invalid':true,'aria-describedby':`${id}-e`}:{}
export function Campo({etiqueta,id,children,obligatorio,error,...props}) { return <div className="fg"><label htmlFor={id}>{etiqueta}{obligatorio&&<span aria-hidden="true" className="ob"> *</span>}</label>{children??<input className="fi" id={id} required={obligatorio} {...atributosError(id,error)} {...props}/>} {error&&<p className="fe ce" id={`${id}-e`}>{error}</p>}</div> }
export function useCambioDePantalla(contenedor) {
  const {pathname}=useLocation()
  useEffect(()=>{let intentos=0;const t=setInterval(()=>{const h1=contenedor.current?.querySelector('h1');if(h1&&h1.textContent.trim()){document.title=`${h1.textContent.trim()} · E-COMERCE`;if(!h1.hasAttribute('tabindex'))h1.setAttribute('tabindex','-1');if(!contenedor.current.contains(document.activeElement)||document.activeElement===document.body)h1.focus();clearInterval(t)}else if(++intentos>30)clearInterval(t)},100);return()=>clearInterval(t)},[pathname,contenedor])
}
const ToastContext=createContext(()=>{})
export function ToastProvider({children}) {
  const [msg,setMsg]=useState(''), t=useRef()
  useEffect(()=>()=>clearTimeout(t.current),[])
  const mostrar=useCallback(m=>{setMsg(m);clearTimeout(t.current);t.current=setTimeout(()=>setMsg(''),5000)},[])
  return <ToastContext.Provider value={mostrar}>{children}<div id="t" className={msg?'on':''} role="status" aria-live="polite">{msg}</div></ToastContext.Provider>
}
export const useToast=()=>useContext(ToastContext)
// Only the management layouts supply this context. Buyer confirmations remain unchanged.
export function useAccion() {
  const toast=useToast(), confirmar=useContext(ContextoConfirmacionPanel), bloqueo=useRef(false)
  const [ocupado,setOcupado]=useState(false),[error,setError]=useState('')
  const ejecutar=async(fn,exito,opciones={})=>{
    if(bloqueo.current)return false
    bloqueo.current=true;setError('')
    try {
      if(confirmar && !opciones.sinConfirmacion){
        const datos=opciones.confirmacion??{titulo:'¿Continuar?',detalle:'Revisa la información. ¿Todo está correcto?',aceptar:'Sí, continuar'}
        if(!await confirmar(datos))return false
      }
      setOcupado(true)
      const r=await fn();if(exito)toast(exito);return r??true
    }catch(e){setError(errorVisible(e));return false}finally{bloqueo.current=false;setOcupado(false)}
  }
  return {ejecutar,ocupado,error,setError}
}
