import {useState} from 'react'
import {dinero, imagenSegura} from '../utils/formato'
function Imagen({url,numero}) {
  const [estado,setEstado]=useState('cargando')
  if(!imagenSegura(url))return <p>Imagen {numero}: enlace no válido.</p>
  return <figure>{estado!=='error'&&<img src={url} alt={`Vista previa ${numero}`} onLoad={()=>setEstado('visible')} onError={()=>setEstado('error')}/>}
    <figcaption>{estado==='visible'?'Imagen visible':estado==='error'?'No se pudo mostrar la imagen':'Cargando imagen…'}</figcaption></figure>
}
export default function ResumenProducto({p,nombres}) {
  return <div className="resumen-producto"><b>{p.nombre}</b><p>{p.descripcion||'Sin descripción'}</p><p>Precio: {dinero(p.precio)} · Existencias: {p.stock} · Mínimo: {p.stock_minimo}</p><p>Categorías: {nombres?.join(', ')||p.categorias?.map(c=>c.nombre).join(', ')||'Sin categorías'}</p><p>Edad: {p.edad_minima??'Sin mínimo'} – {p.edad_maxima??'Sin máximo'}</p><p>Etiquetas: {p.etiquetas?.join(', ')||'Ninguna'}</p>
    {p.imagenes?.length?<div className="resumen-imagenes">{p.imagenes.map((u,i)=><Imagen key={`${i}-${u}`} url={u} numero={i+1}/>)}</div>:<p role="status">No agregaste imágenes. El catálogo mostrará una imagen de sustitución.</p>}
  </div>
}
