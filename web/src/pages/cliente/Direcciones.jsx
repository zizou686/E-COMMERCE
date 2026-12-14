import { useId, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Campo, Carga, Chip, Encabezado, Panel, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
const VACIA = { nombre_direccion: '', calle: '', numero_exterior: '', colonia: '', municipio: '', estado: '', codigo_postal: '', es_principal: false }
export const textoDireccion = (d) => [d.calle, d.numero_exterior, d.colonia, d.municipio, d.estado, `C.P. ${d.codigo_postal}`].filter(Boolean).join(', ')
export function FormDireccion({ alGuardar, alCancelar, confirmarGuardado = false }) {
  const [f, setF] = useState(VACIA)
  const [errores, setErrores] = useState({})
  const id = useId()
  const accion = useAccion()
  const confirmar = useConfirmacionCliente(true)
  const campo = (k, max) => ({ id: `${id}-${k}`, value: f[k], maxLength: max, error: errores[k], onChange: (e) => { setF({ ...f, [k]: e.target.value }); setErrores((prev) => ({ ...prev, [k]: undefined })) } })
  const guardar = async (e) => {
    e.preventDefault()
    const fallos = {}
    if (!f.calle.trim()) fallos.calle = 'Escribe la calle.'
    if (!f.municipio.trim()) fallos.municipio = 'Escribe el municipio o ciudad.'
    if (!f.estado.trim()) fallos.estado = 'Escribe el estado.'
    if (!/^\d{5}$/.test(f.codigo_postal)) fallos.codigo_postal = 'Escribe un código postal de 5 dígitos.'
    setErrores(fallos)
    if (Object.keys(fallos).length) { accion.setError('Revisa los campos señalados.'); document.getElementById(`${id}-${Object.keys(fallos)[0]}`)?.focus(); return }
    const limpio = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
    if (confirmarGuardado && confirmar && !await confirmar({ titulo: '¿Guardar esta dirección?', aceptar: 'Sí, guardar', detalle: <><p>¿Es correcto el lugar donde quieres recibir tus compras?</p><div className="resumen-confirmacion"><b>{limpio.nombre_direccion || 'Dirección'}</b><p>{textoDireccion(limpio)}</p>{limpio.es_principal && <p>Usar como dirección principal.</p>}</div></> })) return
    const d = await accion.ejecutar(() => usuarios.crearDireccion(limpio), 'Dirección guardada', {confirmacion:{titulo:'¿Guardar esta dirección?',detalle:textoDireccion(limpio),aceptar:'Sí, guardar'}})
    if (d) { setF(VACIA); setErrores({}); alGuardar(d) }
  }
  const cancelar = async () => {
    const modificado = Object.keys(VACIA).some((k) => f[k] !== VACIA[k])
    if (confirmarGuardado && modificado && confirmar && !await confirmar({ titulo: '¿Descartar la dirección?', aceptar: 'Sí, descartar', detalle: <p>¿Prefieres dejar esta dirección para después?</p> })) return
    alCancelar?.()
  }
  return <form onSubmit={guardar} noValidate>
    {confirmarGuardado && <p>Escribe la dirección donde recibirás tus pedidos. Los campos con * son obligatorios.</p>}
    <fieldset className="fs" disabled={accion.ocupado}>
      <Campo etiqueta="Nombre (ej. Casa, Oficina)" {...campo('nombre_direccion', 60)} />
      <div className="fr"><Campo etiqueta="Calle" obligatorio autoComplete="address-line1" {...campo('calle', 150)} /><Campo etiqueta="Número" {...campo('numero_exterior', 20)} /></div>
      <div className="fr"><Campo etiqueta="Colonia" {...campo('colonia', 100)} /><Campo etiqueta="Municipio / Ciudad" obligatorio autoComplete="address-level2" {...campo('municipio', 100)} /></div>
      <div className="fr"><Campo etiqueta="Estado" obligatorio autoComplete="address-level1" {...campo('estado', 100)} /><Campo etiqueta="Código postal" obligatorio inputMode="numeric" autoComplete="postal-code" {...campo('codigo_postal', 5)} /></div>
      <label style={{ fontSize: 13 }}><input type="checkbox" checked={f.es_principal} onChange={(e) => setF({ ...f, es_principal: e.target.checked })} /> Usar como principal</label>
    </fieldset>
    <p className="fe" role="alert">{accion.error}</p><div className="ac" style={{ justifyContent: 'flex-start' }}><button type="submit" className="b g" disabled={accion.ocupado}>{accion.ocupado ? 'Guardando…' : 'Guardar dirección'}</button>{alCancelar && <Boton disabled={accion.ocupado} onClick={cancelar}>Cancelar</Boton>}</div>
  </form>
}
export default function Direcciones({ titulo = 'Direcciones de envío', subtitulo }) {
  const lista = useApi(() => usuarios.direcciones(), [])
  const [nueva, setNueva] = useState(false)
  const accion = useAccion()
  const confirmar = useConfirmacionCliente(true)
  const comprador = useLocation().pathname.startsWith('/tienda')
  const { usuario } = useAuth()
  const borrar = async (d) => {
    const aceptado = comprador ? await confirmar({ titulo: '¿Eliminar esta dirección?', aceptar: 'Sí, eliminar', peligro: true, detalle: <p>{textoDireccion(d)}. Ya no podrás elegirla para pedidos nuevos.</p> }) : true
    if (!aceptado) return
    if (await accion.ejecutar(() => usuarios.borrarDireccion(d.id_direccion), 'Dirección eliminada', {confirmacion:{titulo:'¿Eliminar esta dirección?',detalle:textoDireccion(d),peligro:true,aceptar:'Sí, eliminar'}})) lista.recargar()
  }
  return <div className="cd"><Encabezado titulo={comprador ? titulo : 'Direcciones'} subtitulo={comprador ? (subtitulo ?? 'Guarda los lugares donde quieres recibir tus compras.') : 'Administra los lugares desde donde envías tus productos.'}>{!nueva && <Boton variante="g" onClick={() => setNueva(true)}>Agregar dirección</Boton>}</Encabezado>
    {!comprador && <Panel style={{minHeight:0,marginBottom:16}}><h3 style={{marginTop:0}}>Mi tienda</h3><dl style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(180px,1fr))',gap:16,margin:0}}><div><dt className="mu">Vendedor</dt><dd style={{margin:0,fontWeight:600}}>{[usuario?.nombre,usuario?.apellidos].filter(Boolean).join(' ') || '—'}</dd></div><div><dt className="mu">Nombre de la tienda</dt><dd style={{margin:0,fontWeight:600}}>{usuario?.vendedor?.nombre_tienda || '—'}</dd></div></dl></Panel>}
    {accion.error && <div className="bn" role="alert">{accion.error}</div>}{nueva && <Panel style={{ minHeight: 0, marginBottom: 16 }}><FormDireccion confirmarGuardado={comprador} alGuardar={() => { setNueva(false); lista.recargar() }} alCancelar={() => setNueva(false)} /></Panel>}
    <Carga estado={lista}>{(dirs) => dirs.length ? dirs.map((d) => <div key={d.id_direccion} className="oc"><div><b>{d.nombre_direccion || 'Dirección'}</b> {d.es_principal && <Chip tipo="in">Principal</Chip>}<p className="sub" style={{ margin: '8px 0 0' }}>{textoDireccion(d)}</p></div><Boton variante="r" disabled={accion.ocupado} onClick={() => borrar(d)}>Eliminar</Boton></div>) : <p className="em">Aún no tienes direcciones registradas.</p>}</Carga>
  </div>
}
