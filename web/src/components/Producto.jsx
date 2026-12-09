import { Chip, Tabla } from './ui'
import { dinero, imagenSegura } from '../utils/formato'

export const rangoEdad = (p) =>
  p.edad_minima == null && p.edad_maxima == null ? 'Todas' : `${p.edad_minima ?? 0} - ${p.edad_maxima ?? '∞'}`

export function Imagenes({ urls = [] }) {
  const ok = urls.map(imagenSegura).filter(Boolean)
  if (!ok.length) return <p className="em" style={{ padding: 0 }}>Sin imágenes.</p>
  return (
    <div className="im">
      {ok.map((u, i) => (
        <img key={u + i} src={u} alt={`Imagen ${i + 1}`} referrerPolicy="no-referrer" loading="lazy"
             style={{ width: 130, height: 80, objectFit: 'cover', borderRadius: 12 }} />
      ))}
    </div>
  )
}

/** Ficha completa de un producto (para revisión del admin). */
export function FichaProducto({ p }) {
  return (
    <>
      <Tabla
        filas={[p]}
        clave={(x) => x.id_producto}
        columnas={[
          { titulo: 'Producto', celda: (x) => x.nombre },
          { titulo: 'Vendedor', celda: (x) => x.nombre_tienda },
          { titulo: 'Categoría', celda: (x) => x.categorias.map((c) => c.nombre).join(', ') || '—' },
          { titulo: 'Edad', celda: rangoEdad },
          { titulo: 'Precio', celda: (x) => dinero(x.precio) },
        ]}
      />
      <h3>Descripción</h3>
      <div className="bx">{p.descripcion || 'Sin descripción.'}</div>
      {p.etiquetas?.length > 0 && (
        <>
          <h3>Etiquetas</h3>
          {p.etiquetas.map((t) => <span key={t} style={{ color: 'var(--pt)', marginRight: 6 }}>#{t}</span>)}
        </>
      )}
      <h3>Imágenes</h3>
      <Imagenes urls={p.imagenes} />
      {p.motivo_rechazo && (
        <>
          <h3>Motivo de rechazo</h3>
          <div className="bx">{p.motivo_rechazo}</div>
        </>
      )}
      <p style={{ marginTop: 12 }}>Estado: <Chip estado={p.estado} /></p>
    </>
  )
}
