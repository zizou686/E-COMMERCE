import {useState} from 'react'
import {productos} from '../../api/endpoints'
import {useApi} from '../../hooks/useApi'
import {Boton,Carga,Chip,Encabezado,Modal,Panel,Tabla,useAccion} from '../../components/ui'
import {FichaProducto,rangoEdad} from '../../components/Producto'
import {FiltroEstado} from './Pedidos'
import {textoEstado} from '../../utils/formato'
const ESTADOS=['PENDIENTE_REVISION','ACTIVO','AGOTADO','INACTIVO','RECHAZADO','BORRADOR']
export default function Productos(){
 const [estado,setEstado]=useState('PENDIENTE_REVISION'),[ver,setVer]=useState(null),[rechazar,setRechazar]=useState(null),[motivo,setMotivo]=useState('')
 const lista=useApi(()=>productos.listar({estado,limit:200}),[estado]), accion=useAccion()
 const cambiar=async(p,nuevo,motivoRechazo)=>{
   const verbo=nuevo==='RECHAZADO'?'Rechazar':nuevo==='INACTIVO'?'Desactivar':p.estado==='PENDIENTE_REVISION'?'Aprobar':'Reactivar'
   const msg=nuevo==='RECHAZADO'?'Producto rechazado':nuevo==='INACTIVO'?'Producto desactivado':p.estado==='PENDIENTE_REVISION'?'Producto aprobado':'Producto reactivado'
   if(await accion.ejecutar(()=>productos.cambiarEstado(p.id_producto,nuevo,motivoRechazo),msg,{confirmacion:{titulo:`¿${verbo} este producto?`,detalle:<><p>{p.nombre} — {p.nombre_tienda}</p>{motivoRechazo&&<p>Motivo: {motivoRechazo}</p>}</>,aceptar:verbo,peligro:nuevo!=='ACTIVO'}})){
     setVer(null);setRechazar(null);setMotivo('');lista.recargar()
   }else lista.recargar()
 }
 const abrirRechazo=(p)=>{setRechazar(p);setMotivo('');accion.setError('')}
 const acciones=p=>{
   if(p.estado==='PENDIENTE_REVISION')return <><Boton variante="g" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();cambiar(p,'ACTIVO')}}>Aprobar</Boton><Boton variante="r" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();abrirRechazo(p)}}>Rechazar</Boton></>
   if(['ACTIVO','AGOTADO'].includes(p.estado))return <Boton variante="r" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();cambiar(p,'INACTIVO')}}>Desactivar</Boton>
   if(p.estado==='INACTIVO')return <Boton variante="g" disabled={accion.ocupado} onClick={e=>{e.stopPropagation();cambiar(p,'ACTIVO')}}>Reactivar</Boton>
   return null
 }
 return <><Encabezado titulo="Revisión de productos" subtitulo={`Estado: ${estado?textoEstado(estado):'Todos'}`}><FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={textoEstado}/><Boton onClick={lista.recargar}>Actualizar</Boton></Encabezado>{accion.error&&!rechazar&&<div className="bn" role="alert">{accion.error}</div>}<Panel><Carga estado={lista}>{filas=><Tabla filas={filas} clave={p=>p.id_producto} alClic={setVer} columnas={[{titulo:'Producto',celda:p=><button className="ln" onClick={()=>setVer(p)}>{p.nombre}</button>},{titulo:'Vendedor',celda:p=>p.nombre_tienda},{titulo:'Categoría',celda:p=>p.categorias.map(c=>c.nombre).join(', ')||'—'},{titulo:'Edad',celda:rangoEdad},{titulo:'Estado',celda:p=><Chip estado={p.estado}/>},{titulo:'Acciones',celda:acciones}]}/>}</Carga></Panel>
 <Modal abierto={!!ver} alCerrar={()=>setVer(null)} titulo="Revisión de producto">{ver&&<FichaProducto p={ver}/>}<p className="fe" role="alert">{accion.error}</p><div className="ac"><Boton onClick={()=>setVer(null)}>Cerrar</Boton>{ver&&acciones(ver)}</div></Modal>
 <Modal abierto={!!rechazar} alCerrar={()=>setRechazar(null)} titulo="Motivo del rechazo"><p>Producto: {rechazar?.nombre}</p><label htmlFor="mx">Explica qué debe corregir el vendedor</label><textarea className="ta" id="mx" rows={4} maxLength={1000} value={motivo} onChange={e=>setMotivo(e.target.value)}/><p className="fe" role="alert">{accion.error}</p><div className="ac"><Boton disabled={accion.ocupado} onClick={()=>setRechazar(null)}>Cancelar</Boton><Boton variante="r" disabled={accion.ocupado} onClick={()=>motivo.trim()?cambiar(rechazar,'RECHAZADO',motivo.trim()):accion.setError('Escribe el motivo para continuar.')}>Rechazar</Boton></div></Modal></>
}
