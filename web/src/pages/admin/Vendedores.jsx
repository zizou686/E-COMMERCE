import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { productos, vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Avatar, Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FiltroEstado } from './Pedidos'
import { DialogoSuspension } from './Clientes'
import { dinero, fecha, iniciales, textoEstado, nombreCompleto } from '../../utils/formato'

const ESTADOS = ['PENDIENTE', 'ACTIVO', 'RECHAZADO', 'SUSPENDIDO', 'INACTIVO']
const etiquetaEstado = estado => ({ PENDIENTE: 'Pendiente de autorización', RECHAZADO: 'Solicitud rechazada' }[estado] ?? textoEstado(estado))
const esSolicitud = v => ['PENDIENTE','RECHAZADO'].includes(v.estado)

function DetalleVendedor({ v }) {
  const datos = useApi(async () => {
    const [est, prods] = await Promise.all([vendedores.estadisticas(v.id_vendedor), productos.listar({ id_vendedor: v.id_vendedor, limit: 200 })])
    return { est, prods }
  }, [v.id_vendedor])
  return <Carga estado={datos}>{({ est, prods }) => <>
    <div className="sx">
      <div><b>Pedidos</b><div className="bx">{est.numero_pedidos}</div></div>
      <div><b>Ventas</b><div className="bx">{dinero(est.ventas_realizadas)}</div></div>
      <div><b>Incumplimientos</b><div className="bx" style={{ color: est.incumplimientos_envio ? 'var(--rt)' : undefined }}>{est.incumplimientos_envio}</div></div>
    </div>
    <h3>Lista de productos</h3>
    {prods.length ? <ul>{prods.map(p => <li key={p.id_producto}>{p.nombre} — <Chip estado={p.estado}/></li>)}</ul> : <p className="em" style={{padding:0}}>Sin productos.</p>}
  </>}</Carga>
}

export default function Vendedores() {
  const [params, setParams] = useSearchParams()
  const filtro = params.get('estado') || ''
  const estado = ESTADOS.includes(filtro) ? filtro : ''
  const setEstado = v => setParams(v ? { estado:v } : {}, { replace:true })
  const [ver, setVer] = useState(null)
  const [suspender, setSuspender] = useState(null)
  const lista = useApi(() => vendedores.listar({ estado, limit: 200 }), [estado])
  const accion = useAccion()
  const abrir = v => { accion.setError(''); setVer(v) }

  const cambiar = async (v, nuevo) => {
    if (!v) return
    const titulo = nuevo === 'ACTIVO' ? '¿Activar esta cuenta?' : nuevo === 'SUSPENDIDO' ? '¿Suspender esta cuenta?' : '¿Bloquear esta cuenta?'
    const ok = await accion.ejecutar(() => vendedores.cambiarEstado(v.id_vendedor, nuevo), nuevo === 'ACTIVO' ? 'Vendedor activado' : `Vendedor ${textoEstado(nuevo).toLowerCase()}`, {confirmacion:{titulo,detalle:v.nombre_tienda,aceptar:'Sí, continuar',peligro:nuevo!=='ACTIVO'}})
    if (ok) { setSuspender(null); setVer(null); lista.recargar() }
  }

  const decidir = async (v, autorizar) => {
    const ok = await accion.ejecutar(() => vendedores.resolverSolicitud(v.id_vendedor, autorizar ? 'ACTIVO' : 'RECHAZADO'), autorizar ? 'Cuenta de vendedor autorizada' : 'Solicitud rechazada', {confirmacion:{
      titulo:autorizar ? '¿Autorizar esta tienda?' : '¿Rechazar esta solicitud?',
      detalle:autorizar ? `${v.nombre_tienda} podrá ingresar y comenzar a vender.` : `${v.nombre_tienda} no podrá ingresar como vendedor. Revisa los datos antes de decidir.`,
      aceptar:autorizar ? 'Sí, autorizar' : 'Sí, rechazar', peligro:!autorizar
    }})
    if (ok) { setVer(null); lista.recargar() }
  }

  return <>
    <Encabezado titulo="Gestión de vendedores" subtitulo="Revisa las solicitudes de nuevas tiendas y administra las cuentas autorizadas.">
      <Boton disabled={lista.cargando} onClick={lista.recargar}>Actualizar</Boton>
      <FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={etiquetaEstado}/>
    </Encabezado>
    {accion.error && !suspender && !ver && <div className="bn" role="alert">{accion.error}</div>}
    <Panel><Carga estado={lista}>{filas => <Tabla filas={filas} clave={v=>v.id_vendedor} alClic={abrir} vacio={estado==='PENDIENTE'?'No hay solicitudes pendientes.':'No hay vendedores en esta vista.'} columnas={[
      {titulo:'Foto',celda:v=><Avatar texto={iniciales(v.nombre_tienda)}/>},
      {titulo:'Tienda',celda:v=><button type="button" className="ln" onClick={e=>{e.stopPropagation();abrir(v)}}>{v.nombre_tienda}</button>},
      {titulo:'Correo',celda:v=>v.correo},
      {titulo:'Estado',celda:v=><Chip estado={v.estado}>{etiquetaEstado(v.estado)}</Chip>},
      {titulo:'Acción',celda:v=>esSolicitud(v) ? <Boton onClick={e=>{e.stopPropagation();abrir(v)}}>{v.estado==='PENDIENTE'?'Revisar solicitud':'Ver detalle'}</Boton> : v.estado==='ACTIVO' ? <Boton variante="r" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();accion.setError('');setSuspender(v)}}>Suspender</Boton> : <Boton variante="g" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();cambiar(v,'ACTIVO')}}>Activar</Boton>}
    ]}/>}</Carga></Panel>
    <Modal abierto={!!ver} alCerrar={()=>{if(!accion.ocupado)setVer(null)}} titulo={ver&&esSolicitud(ver)?'Detalle de la solicitud':'Detalle del vendedor'}>
      {ver&&<>
        <div className="dh"><Avatar texto={iniciales(ver.nombre_tienda)}/><div><div className="n">{ver.nombre_tienda}</div>{ver.correo}</div><div className="r2"><Chip estado={ver.estado}>{etiquetaEstado(ver.estado)}</Chip></div></div>
        <div className="vendedor-solicitud-detalle">
          <dl><div><dt>Nombre del solicitante</dt><dd>{nombreCompleto(ver)||'—'}</dd></div><div><dt>Edad</dt><dd>{ver.edad??'—'}</dd></div><div><dt>Fecha de registro</dt><dd>{fecha(ver.fecha_creacion)}</dd></div></dl>
          <div><h3>Descripción de la tienda</h3><p className="bx">{ver.descripcion || 'Sin descripción.'}</p></div>
        </div>
        {!esSolicitud(ver)&&<DetalleVendedor v={ver}/>}
        {ver.estado==='PENDIENTE'&&<p className="mu">Revisa los datos de la tienda antes de tomar una decisión.</p>}
        <p className="fe" role="alert">{accion.error}</p>
        <div className="ac vendedor-solicitud-acciones">
          <Boton variante="gy" disabled={accion.ocupado} onClick={()=>setVer(null)}>Cerrar</Boton>
          {ver.estado==='PENDIENTE'&&<><Boton variante="r" disabled={accion.ocupado} onClick={()=>decidir(ver,false)}>Rechazar solicitud</Boton><Boton variante="g" disabled={accion.ocupado} onClick={()=>decidir(ver,true)}>Autorizar vendedor</Boton></>}
        </div>
      </>}
    </Modal>
    <DialogoSuspension key={suspender?.id_vendedor} objetivo={suspender} nombre={`Vendedor: ${suspender?.nombre_tienda ?? ''}`} alCerrar={()=>setSuspender(null)} alConfirmar={nuevo=>cambiar(suspender,nuevo)} accion={accion}/>
  </>
}
