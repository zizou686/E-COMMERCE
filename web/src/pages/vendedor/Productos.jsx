import {useNavigate} from 'react-router-dom'
import {useAuth} from '../../auth/AuthContext'
import {productos} from '../../api/endpoints'
import {api,id} from '../../api/cliente'
import {useApi} from '../../hooks/useApi'
import {Boton,Carga,Chip,Encabezado,Panel,Tabla,useAccion} from '../../components/ui'
import ResumenProducto from '../../components/ResumenProducto'
import {dinero} from '../../utils/formato'
export default function Productos(){
  const {usuario}=useAuth(), navigate=useNavigate(), idV=usuario.vendedor?.id_vendedor
  const lista=useApi(()=>productos.listar({id_vendedor:idV,limit:200}),[idV]), accion=useAccion()
  const cambiar=async(p,estado,verbo,msg)=>{
    if(await accion.ejecutar(()=>productos.cambiarEstado(p.id_producto,estado),msg,{confirmacion:{titulo:`¿${verbo} este producto?`,detalle:estado==='PENDIENTE_REVISION'?<><p>Revisa los datos y las imágenes antes de enviarlo al administrador.</p><ResumenProducto p={p}/></>:<p>{p.nombre}</p>,aceptar:verbo,peligro:estado==='INACTIVO'}}))lista.recargar()
  }
  const retirar=async(p,editar)=>{
    if(await accion.ejecutar(()=>api.post(`/productos/${id(p.id_producto)}/retirar-revision`),'Producto devuelto a borrador',{confirmacion:{titulo:'¿Retirar de revisión?',detalle:`¿Quieres retirar ${p.nombre}? Podrás revisarlo con calma y enviarlo otra vez.`,aceptar:editar?'Retirar y editar':'Retirar'}})){
      lista.recargar();if(editar)navigate(`/vendedor/productos/nuevo?editar=${id(p.id_producto)}`)
    }
  }
  const eliminar=async p=>{
    if(await accion.ejecutar(()=>api.del(`/productos/${id(p.id_producto)}`),'Producto eliminado',{
      confirmacion:{titulo:'¿Eliminar este producto?',detalle:<p><b>{p.nombre}</b><br/>¿Seguro que quieres eliminarlo? No podrás recuperarlo.</p>,aceptar:'Sí, eliminar',peligro:true}
    }))lista.recargar()
  }
  const editar=p=>navigate(`/vendedor/productos/nuevo?editar=${id(p.id_producto)}`)
  const acciones=p=><div className="cliente-acciones" style={{display:'flex',flexWrap:'wrap',gap:6}}>
    {['BORRADOR','RECHAZADO'].includes(p.estado)&&<><Boton disabled={accion.ocupado} onClick={()=>editar(p)}>Editar</Boton><Boton variante="g" disabled={accion.ocupado} onClick={()=>cambiar(p,'PENDIENTE_REVISION','Enviar a revisión','Producto enviado a revisión')}>Enviar a revisión</Boton></>}
    {p.estado==='PENDIENTE_REVISION'&&<><Boton disabled={accion.ocupado} onClick={()=>retirar(p,true)}>Retirar y editar</Boton><Boton variante="r" disabled={accion.ocupado} onClick={()=>retirar(p,false)}>Retirar revisión</Boton></>}
    {['BORRADOR','RECHAZADO','PENDIENTE_REVISION'].includes(p.estado)&&<Boton variante="r" disabled={accion.ocupado} onClick={()=>eliminar(p)}>Eliminar</Boton>}
    {['ACTIVO','AGOTADO'].includes(p.estado)&&<Boton variante="r" disabled={accion.ocupado} onClick={()=>cambiar(p,'INACTIVO','Desactivar','Producto desactivado')}>Desactivar</Boton>}
    {p.estado==='INACTIVO'&&<Boton disabled={accion.ocupado} onClick={()=>cambiar(p,'ACTIVO','Reactivar','Producto reactivado')}>Reactivar</Boton>}
  </div>
  return <><Encabezado titulo="Productos" subtitulo="Administra tus productos. Retira un producto de revisión si necesitas corregirlo."><Boton variante="g" onClick={()=>navigate('/vendedor/productos/nuevo')}>Agregar producto</Boton><Boton onClick={lista.recargar}>Actualizar</Boton></Encabezado>{accion.error&&<div className="bn" role="alert">{accion.error}</div>}<Panel><Carga estado={lista}>{filas=><Tabla filas={filas} clave={p=>p.id_producto} vacio="Aún no tienes productos. Usa Agregar producto." columnas={[{titulo:'Producto',celda:p=><>{p.nombre}{p.estado==='RECHAZADO'&&p.motivo_rechazo&&<small className="mu">Motivo: {p.motivo_rechazo}</small>}</>},{titulo:'Categoría',celda:p=>p.categorias.map(c=>c.nombre).join(', ')||'—'},{titulo:'Precio',celda:p=>dinero(p.precio)},{titulo:'Stock',celda:p=>p.stock},{titulo:'Estado',celda:p=><Chip estado={p.estado}/>},{titulo:'Acciones',celda:acciones}]}/>}</Carga></Panel></>
}
