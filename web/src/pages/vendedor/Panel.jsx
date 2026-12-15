import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { productos, usuarios, vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Encabezado, Modal, useAccion } from '../../components/ui'
import { api, id } from '../../api/cliente'
import { DetalleIncidencia } from '../../components/DetalleIncidencia'
import { fechaHora } from '../../utils/formato'
import { listarInventarioCompleto, stockBajoActivo } from '../../utils/inventario'

function DetalleAvisoVendedor({ aviso }) {
  const referencia = /^Reporte #(\d+)\b/i.exec(aviso.mensaje)?.[1]
  const esReporte = aviso.tipo === 'REPORTE_RESUELTO' && referencia && aviso.id_pedido
  const datos = useApi(() => esReporte ? api.get(`/pedidos/${id(aviso.id_pedido)}/reportes/${id(referencia)}`) : Promise.resolve(null), [aviso.id_notificacion])
  return <div className="aviso-detalle">
    <p>{aviso.mensaje}</p><small className="mu">{fechaHora(aviso.fecha_creacion)}</small>
    {esReporte && <Carga estado={datos}>{r=>r&&<DetalleIncidencia incidencia={r}/>}</Carga>}
  </div>
}
const titulosAviso = {VENDEDOR_AUTORIZADO:'Tu tienda fue autorizada', REPORTE_RESUELTO:'Un cliente reportó un problema', RESPUESTA_REPORTE:'Respuesta a un reporte anterior', NUEVO_PEDIDO:'Nueva compra', RECORDATORIO_ENVIO:'Recordatorio de envío', INCUMPLIMIENTO_ENVIO:'Envío fuera de plazo'}
async function avisosVendedor(leida) {
  const visibles = []
  for (let offset=0; visibles.length<6; offset+=100) {
    const lote=await usuarios.notificaciones({leida,limit:100,offset})
    visibles.push(...lote.filter(n=>n.tipo!=='ALERTA_INVENTARIO'))
    if(lote.length<100)break
  }
  return visibles.slice(0,6)
}
export default function Panel() {
  const { usuario } = useAuth(), idV = usuario.vendedor?.id_vendedor
  const navigate = useNavigate()
  const datos = useApi(async () => {
    const [est, inventario] = await Promise.all([vendedores.estadisticas(idV), listarInventarioCompleto(productos, idV, {estado:'ACTIVO',stock_bajo:true})])
    return {est, bajos:inventario.filter(stockBajoActivo)}
  }, [idV])
  const [leidas,setLeidas]=useState(false)
  const avisos = useApi(()=>avisosVendedor(leidas), [leidas])
  const accion=useAccion(), [seleccion,setSeleccion]=useState(null)
  const leer=async n=>{if(await accion.ejecutar(()=>usuarios.marcarLeida(n.id_notificacion),null,{sinConfirmacion:true}))avisos.recargar()}
  const recargar = () => { datos.recargar(); avisos.recargar() }
  useEffect(() => {
    const actualizar = () => { if(document.visibilityState==='visible') {datos.recargar();avisos.recargar()} }
    window.addEventListener('focus',actualizar)
    document.addEventListener('visibilitychange',actualizar)
    const timer = setInterval(actualizar,30000)
    return () => {clearInterval(timer);window.removeEventListener('focus',actualizar);document.removeEventListener('visibilitychange',actualizar)}
  },[datos.recargar,avisos.recargar])
  const modulos = [['Productos','Agregar y administrar','/vendedor/productos'],['Inventario','Existencias y stock','/vendedor/inventario'],['Pedidos','Preparar y enviar','/vendedor/pedidos'],['Ventas y estadísticas','Resultados de tu tienda','/vendedor/ventas'],['Direcciones','Lugares de envío','/vendedor/configuracion']]
  return <><Encabezado titulo="Panel principal" subtitulo="Aquí tienes un resumen de la actividad de tu tienda."><Boton onClick={recargar} disabled={datos.cargando||avisos.cargando}>Actualizar</Boton></Encabezado>
    <Carga estado={datos}>{({est,bajos})=>{const pe=est.pedidos_por_estado??{};const tarjetas=[['Pedidos pendientes',pe.PENDIENTE_ENTREGA??0,'Por revisar y procesar','/vendedor/pedidos'],['Pedidos en preparación',(pe.EN_PREPARACION??0)+(pe.LISTO_PARA_ENVIO??0),'En preparación','/vendedor/pedidos'],['Pedidos enviados',pe.ENVIADO??0,'En camino','/vendedor/pedidos'],['Pedidos entregados',pe.ENTREGADO??0,'Entregados a clientes','/vendedor/pedidos'],['Alertas de inventario',bajos.length,'Productos activos con pocas existencias','/vendedor/inventario',true]];return <div className="k5">{tarjetas.map(([l,v,s,ruta,rojo])=><button key={l} className="c" onClick={()=>navigate(ruta)}>{l}<b className={rojo&&v?'rt':undefined}>{v}</b><span>{s}</span></button>)}</div>}}</Carga>
    <div className="dg"><div className="pn" style={{flex:2,minWidth:280,minHeight:0}}><h3 style={{marginTop:0}}>Módulos de tu tienda</h3><div className="k">{modulos.map(([l,s,ruta])=><button key={l} className="c" onClick={()=>navigate(ruta)}>{l}<span>{s}</span></button>)}</div></div>
    <div className="al" style={{flex:1}}><b>Notificaciones importantes</b><div className="aviso-acciones" aria-label="Filtrar notificaciones"><Boton aria-pressed={!leidas} onClick={()=>setLeidas(false)}>Pendientes</Boton><Boton aria-pressed={leidas} onClick={()=>setLeidas(true)}>Leídas</Boton></div><p className="fe" role="alert">{accion.error}</p><Carga estado={datos}>{({bajos})=>bajos.length>0&&<div className="nt"><b>Existencias bajas</b>{bajos.slice(0,5).map(p=><div key={p.id_producto}>{p.nombre}: {p.stock} disponibles (mínimo {p.stock_minimo})</div>)}{bajos.length>5&&<small>Y {bajos.length-5} más.</small>}<Boton onClick={()=>navigate('/vendedor/inventario')}>Ver inventario</Boton></div>}</Carga><Carga estado={avisos}>{lista=>lista.length?lista.map(n=><article key={n.id_notificacion} className="nt aviso-tarjeta"><b>{titulosAviso[n.tipo]??n.tipo.replaceAll('_',' ').toLowerCase()}</b><p>{n.mensaje}</p><small>{fechaHora(n.fecha_creacion)}</small><div className="aviso-acciones">{n.tipo==='REPORTE_RESUELTO'&&<Boton onClick={()=>setSeleccion(n)}>Ver detalle</Boton>}{!n.leida&&<Boton disabled={accion.ocupado} onClick={()=>leer(n)}>Marcar como leída</Boton>}</div></article>):<p className="em" style={{padding:0}}>{leidas?"Aún no hay avisos leídos.":"No tienes avisos pendientes."}</p>}</Carga></div></div>
    <Modal abierto={!!seleccion} alCerrar={()=>setSeleccion(null)} titulo="Detalle de la notificación">{seleccion&&<><DetalleAvisoVendedor key={seleccion.id_notificacion} aviso={seleccion}/><div className="ac"><Boton onClick={()=>setSeleccion(null)}>Cerrar</Boton></div></>}</Modal>
  </>
}
