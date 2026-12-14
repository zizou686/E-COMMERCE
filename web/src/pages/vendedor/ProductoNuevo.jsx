import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { categorias as apiCategorias, productos } from '../../api/endpoints'
import { api, id } from '../../api/cliente'
import { useApi } from '../../hooks/useApi'
import { atributosError, Boton, Campo, Carga, Check, Encabezado, useAccion } from '../../components/ui'
import { useConfirmacionPanel } from '../../components/ConfirmacionPanel'
import ResumenProducto from '../../components/ResumenProducto'
import { imagenSegura } from '../../utils/formato'
const vacio={nombre:'',descripcion:'',precio:'',stock:'',stock_minimo:'5',edad_minima:'0',edad_maxima:'',etiquetas:'',imagenes:''}
const convertir=p=>p?{nombre:p.nombre,descripcion:p.descripcion??'',precio:String(p.precio),stock:String(p.stock),stock_minimo:String(p.stock_minimo),edad_minima:p.edad_minima??'',edad_maxima:p.edad_maxima??'',etiquetas:(p.etiquetas??[]).join(', '),imagenes:(p.imagenes??[]).join('\n')}:vacio
function FormularioProducto({producto}) {
  const navigate=useNavigate(), confirmar=useConfirmacionPanel(), cats=useApi(()=>apiCategorias.listar(),[]), accion=useAccion()
  const [f,setF]=useState(()=>convertir(producto)),[sel,setSel]=useState(()=>producto?.categorias.map(c=>c.id_categoria)??[]),[errores,setErrores]=useState({})
  const [idGuardado,setIdGuardado]=useState(producto?.id_producto??null)
  const idRef=useRef(producto?.id_producto??null)
  const campo=k=>({value:f[k],onChange:e=>setF(prev=>({...prev,[k]:e.target.value}))})
  const alternar=id=>setSel(prev=>prev.includes(id)?prev.filter(x=>x!==id):[...prev,id])
  const volver=async()=>{
    const modificado=JSON.stringify(f)!==JSON.stringify(convertir(producto))||JSON.stringify(sel)!==JSON.stringify(producto?.categorias.map(c=>c.id_categoria)??[])
    if(modificado&&!await confirmar({titulo:'¿Salir del formulario?',detalle:'¿Quieres dejar este producto para después? Recuerda que aún tienes cambios sin guardar.',aceptar:'Salir sin guardar'}))return
    navigate('/vendedor/productos')
  }
  const guardar=async(enviar)=>{
    const precio=Number(f.precio), stock=Number(f.stock), minimo=Number(f.stock_minimo||0)
    const urls=f.imagenes.split('\n').map(x=>x.trim()).filter(Boolean)
    const emin=f.edad_minima===''?null:Number(f.edad_minima), emax=f.edad_maxima===''?null:Number(f.edad_maxima)
    const e={}; const edadValida=n=>n===null||(Number.isInteger(n)&&n>=0&&n<=120)
    if(!f.nombre.trim())e.fn='Escribe el nombre del producto.'
    if(enviar&&!f.descripcion.trim())e.fd='Escribe una descripción para enviarlo a revisión.'
    if(enviar&&!sel.length)e.fc='Elige al menos una categoría.'
    if(urls.length>10)e.fi='Agrega como máximo 10 imágenes.'
    else if(urls.some(u=>!imagenSegura(u)))e.fi='Cada imagen debe tener una dirección HTTPS válida.'
    if(!Number.isFinite(precio)||precio<=0||precio>99999999.99)e.fp='Escribe un precio válido mayor a cero.'
    if(f.stock===''||!Number.isInteger(stock)||stock<0||stock>2147483647)e.fs='Escribe un número entero de existencias válido.'
    if(!Number.isInteger(minimo)||minimo<0||minimo>2147483647)e.fm='Escribe un mínimo entero válido.'
    if(!edadValida(emin))e.fa='Escribe una edad de 0 a 120.'
    if(!edadValida(emax)||(emin!==null&&emax!==null&&emin>emax))e.fb='Escribe una edad válida, igual o mayor que la mínima.'
    setErrores(e)
    if(Object.keys(e).length){accion.setError('Revisa los campos marcados.');const primero=Object.keys(e)[0];setTimeout(()=> (primero==='fc'?document.querySelector('#fc button'):document.getElementById(primero))?.focus(),0);return}
    const datos={nombre:f.nombre.trim(),descripcion:f.descripcion.trim()||null,precio:precio.toFixed(2),stock,stock_minimo:minimo,edad_minima:emin,edad_maxima:emax,categorias:sel,etiquetas:f.etiquetas.split(',').map(x=>x.trim()).filter(Boolean).slice(0,20),imagenes:urls.slice(0,10)}
    const nombres=(cats.datos??[]).filter(c=>sel.includes(c.id_categoria)).map(c=>c.nombre)
    const ok=await accion.ejecutar(async()=>{
      const p=idRef.current?await api.patch(`/productos/${id(idRef.current)}/borrador`,datos):await productos.crear(datos)
      idRef.current=p.id_producto;setIdGuardado(p.id_producto)
      // If submitting fails, the saved draft is reused on retry rather than creating a duplicate.
      if(enviar)await productos.cambiarEstado(p.id_producto,'PENDIENTE_REVISION')
      return p
    },enviar?'Producto enviado a revisión':'Borrador guardado',{confirmacion:{titulo:enviar?'¿Enviar este producto a revisión?':'¿Guardar este borrador?',detalle:<><p>{enviar?'¿Todo está listo? Revisa los datos y las imágenes antes de enviarlo.':'Guárdalo para continuar cuando quieras.'}</p><ResumenProducto p={datos} nombres={nombres}/></>,aceptar:enviar?'Sí, enviar a revisión':'Sí, guardar'}})
    if(ok)navigate('/vendedor/productos')
  }
  return <><Encabezado titulo={producto?'Editar producto':'Agregar producto'} subtitulo="Completa los datos y revisa la vista previa antes de enviar."><Boton disabled={accion.ocupado} onClick={volver}>Volver a productos</Boton></Encabezado>
    <div className="pn"><fieldset className="fs" disabled={accion.ocupado}><h2 className="sec" style={{marginTop:0}}>Información general</h2>
    <Campo etiqueta="Nombre" id="fn" maxLength={150} obligatorio error={errores.fn} {...campo('nombre')}/>
    <Campo etiqueta="Descripción" id="fd" error={errores.fd}><textarea id="fd" className="ta" rows={3} maxLength={2000} {...atributosError('fd',errores.fd)} {...campo('descripcion')}/></Campo>
    <fieldset className="fs" id="fc" {...atributosError('fc',errores.fc)}><legend className="lbl">Categorías</legend><Carga estado={cats}>{lista=><div className="seg">{lista.map(c=><button key={c.id_categoria} type="button" className="chp" aria-pressed={sel.includes(c.id_categoria)} onClick={()=>alternar(c.id_categoria)}>{sel.includes(c.id_categoria)&&<Check/>}{c.nombre}</button>)}</div>}</Carga>{errores.fc&&<p className="fe ce" id="fc-e">{errores.fc}</p>}</fieldset>
    <Campo etiqueta="Etiquetas (separadas por comas)" id="ft" maxLength={300} {...campo('etiquetas')}/>
    <Campo etiqueta="Imágenes (un enlace HTTPS por línea)" id="fi" error={errores.fi}><textarea id="fi" className="ta" rows={3} maxLength={3000} {...atributosError('fi',errores.fi)} {...campo('imagenes')}/></Campo>
    <h2 className="sec">Precio e inventario</h2><div className="fr"><Campo etiqueta="Precio" id="fp" type="number" min="0.01" step="0.01" obligatorio error={errores.fp} {...campo('precio')}/><Campo etiqueta="Stock" id="fs" type="number" min="0" step="1" obligatorio error={errores.fs} {...campo('stock')}/><Campo etiqueta="Stock mínimo" id="fm" type="number" min="0" step="1" error={errores.fm} {...campo('stock_minimo')}/></div>
    <h2 className="sec">Público objetivo</h2><div className="fr"><Campo etiqueta="Edad mínima" id="fa" type="number" min="0" max="120" error={errores.fa} {...campo('edad_minima')}/><Campo etiqueta="Edad máxima (vacío = sin límite)" id="fb" type="number" min="0" max="120" error={errores.fb} {...campo('edad_maxima')}/></div>
    </fieldset><p className="mu">{idGuardado?`Borrador #${idGuardado}. `:''}El administrador debe aprobar el producto para que aparezca en el catálogo.</p><p className="fe" role="alert">{accion.error}</p></div>
    <div className="ac"><Boton disabled={accion.ocupado} onClick={volver}>Cancelar</Boton><Boton disabled={accion.ocupado} onClick={()=>guardar(false)}>Guardar borrador</Boton><Boton variante="g" disabled={accion.ocupado} onClick={()=>guardar(true)}>{accion.ocupado?'Procesando…':'Enviar a revisión'}</Boton></div></>
}
function EdicionProducto({editar}) {
  const navigate=useNavigate()
  const datos=useApi(()=>productos.obtener(editar),[editar])
  return <Carga estado={datos}>{p=>p&&['BORRADOR','RECHAZADO'].includes(p.estado)?<FormularioProducto key={p.id_producto} producto={p}/>:<><Encabezado titulo="Producto no editable"/><p>El producto debe estar en borrador o rechazado. Actualiza la lista de productos.</p><Boton onClick={()=>navigate('/vendedor/productos')}>Volver</Boton></>}</Carga>
}

export default function ProductoNuevo() {
  const [params]=useSearchParams()
  const editar=params.get('editar')
  return editar ? <EdicionProducto key={editar} editar={editar}/> : <FormularioProducto key="nuevo"/>
}
