import { Link,useNavigate,useParams } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton,Carga,Chip,Encabezado,useAccion } from '../../components/ui'
import { Historial,InfoPedido } from '../../components/Pedido'
import { dinero,fecha } from '../../utils/formato'
const SIGUIENTE={
 PENDIENTE_ENTREGA:['Marcar como en preparación',id=>pedidos.cambiarEstado(id,'EN_PREPARACION'),'Pedido en preparación','Comenzarás a preparar los productos del pedido.'],
 EN_PREPARACION:['Marcar como listo para envío',id=>pedidos.cambiarEstado(id,'LISTO_PARA_ENVIO'),'Pedido listo para envío','Confirma que todos los artículos están preparados.'],
 LISTO_PARA_ENVIO:['Registrar envío con paquetería',id=>pedidos.crearEnvio(id),'Envío registrado: pedido enviado','¿Ya está listo el paquete? Revisa la dirección de salida antes de continuar.']
}
export default function PedidoDetalle(){
 const {idPedido}=useParams(), navigate=useNavigate(), accion=useAccion()
 const datos=useApi(async()=>{const [p,h]=await Promise.all([pedidos.obtener(idPedido),pedidos.historial(idPedido)]);return {p,h}},[idPedido])
 const avanzar=async p=>{const [titulo,fn,msg,detalle]=SIGUIENTE[p.estado];if(await accion.ejecutar(()=>fn(p.id_pedido),msg,{confirmacion:{titulo:`¿${titulo}?`,detalle:`${detalle}`,aceptar:'Sí, continuar'}}))datos.recargar()}
 return <><Encabezado titulo="Preparación del pedido" subtitulo="Consulta la información y actualiza el estado cuando completes cada paso."><Boton onClick={()=>navigate('/vendedor/pedidos')}>Volver a pedidos</Boton><Boton onClick={datos.recargar} disabled={datos.cargando||accion.ocupado}>Actualizar</Boton></Encabezado><Carga estado={datos}>{({p,h})=>{const sig=SIGUIENTE[p.estado];return <>
 <div className="pn" style={{minHeight:0,marginBottom:16}}><b style={{fontSize:18}}>Pedido #{p.id_pedido}</b> <Chip estado={p.estado}/><p className="sub" style={{margin:'8px 0 0'}}>Realizado el {fecha(p.fecha)} · Total: {dinero(p.total)}</p></div>
 {p.estado==='ENTREGADO'&&<div className="entrega-finalizada" role="status"><b>Entrega completada.</b> El cliente ya recibió su pedido.</div>}
 <div className="dg"><div className="pn" style={{flex:1,minWidth:280,minHeight:0}}><h3>Información del pedido</h3><InfoPedido pedido={p}/></div><div className="pn" style={{flex:1,minWidth:280,minHeight:0}}><h3>Historial</h3><Historial historial={h}/></div></div>
 {sig&&<div className="pn" style={{minHeight:0,marginTop:16}}><h3>Actualizar estado del pedido</h3>{p.estado==='LISTO_PARA_ENVIO'&&<p>Necesitas una <Link className="lnk" to="/vendedor/configuracion">dirección de origen</Link> para registrar el envío.</p>}<Boton variante="g" disabled={accion.ocupado} onClick={()=>avanzar(p)}>{sig[0]}</Boton><p className="fe" role="alert">{accion.error}</p></div>}
 </>}}</Carga></>
}
