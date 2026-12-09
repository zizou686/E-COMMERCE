import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { categorias as apiCategorias, productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Campo, Carga, Check, Encabezado, useAccion } from '../../components/ui'
import { imagenSegura } from '../../utils/formato'

export default function ProductoNuevo() {
  const navigate = useNavigate()
  const cats = useApi(() => apiCategorias.listar(), [])
  const accion = useAccion()
  const [f, setF] = useState({ nombre: '', descripcion: '', precio: '', stock: '', stock_minimo: '5', edad_minima: '0', edad_maxima: '', etiquetas: '', imagenes: '' })
  const [sel, setSel] = useState([])
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const alternar = (idc) => setSel(sel.includes(idc) ? sel.filter((x) => x !== idc) : [...sel, idc])

  const guardar = async (enviarRevision) => {
    const precio = Number(f.precio)
    const stock = parseInt(f.stock, 10)
    const urls = f.imagenes.split('\n').map((x) => x.trim()).filter(Boolean)
    if (!f.nombre.trim() || !(precio > 0) || !(stock >= 0)) return accion.setError('Escribe al menos nombre, precio (mayor a 0) y stock.')
    if (enviarRevision && (!f.descripcion.trim() || !sel.length)) return accion.setError('Para enviar a revisión completa la descripción y elige al menos una categoría.')
    if (urls.some((u) => !imagenSegura(u))) return accion.setError('Las imágenes deben ser direcciones que empiecen con https://')
    const emin = f.edad_minima === '' ? null : parseInt(f.edad_minima, 10)
    const emax = f.edad_maxima === '' ? null : parseInt(f.edad_maxima, 10)
    if (emin != null && emax != null && emin > emax) return accion.setError('La edad mínima no puede ser mayor que la máxima.')

    const datos = {
      nombre: f.nombre.trim(),
      descripcion: f.descripcion.trim() || null,
      precio: precio.toFixed(2),
      stock,
      stock_minimo: parseInt(f.stock_minimo || '0', 10),
      edad_minima: emin,
      edad_maxima: emax,
      categorias: sel,
      etiquetas: f.etiquetas.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 20),
      imagenes: urls.slice(0, 10),
    }
    const ok = await accion.ejecutar(async () => {
      const p = await productos.crear(datos)
      if (enviarRevision) await productos.cambiarEstado(p.id_producto, 'PENDIENTE_REVISION')
    }, enviarRevision ? 'Producto enviado a revisión' : 'Borrador guardado')
    if (ok) navigate('/vendedor/productos')
  }

  return (
    <>
      <Encabezado titulo="Agregar producto" subtitulo="Completa la información para publicar un nuevo producto.">
        <Boton onClick={() => navigate('/vendedor/productos')}>Volver a la lista</Boton>
      </Encabezado>
      <div className="pn">
        <h3 style={{ marginTop: 0 }}>Información general</h3>
        <Campo etiqueta="Nombre" id="fn" maxLength={150} {...campo('nombre')} />
        <Campo etiqueta="Descripción" id="fd">
          <textarea className="ta" id="fd" rows={3} maxLength={2000} style={{ margin: 0 }} {...campo('descripcion')} />
        </Campo>
        <p className="lbl" style={{ marginTop: 0 }}>Categorías</p>
        <Carga estado={cats}>
          {(lista) => (
            <div className="seg">
              {lista.map((c) => (
                <button key={c.id_categoria} type="button" className="chp" aria-pressed={sel.includes(c.id_categoria)} onClick={() => alternar(c.id_categoria)}>
                  {sel.includes(c.id_categoria) && <Check />}
                  {c.nombre}
                </button>
              ))}
            </div>
          )}
        </Carga>
        <Campo etiqueta="Etiquetas (separadas por comas)" id="ft" maxLength={300} {...campo('etiquetas')} />
        <Campo etiqueta="Imágenes (una URL https:// por línea)" id="fi">
          <textarea className="ta" id="fi" rows={2} maxLength={3000} style={{ margin: 0 }} {...campo('imagenes')} />
        </Campo>
        <h3>Precio e inventario</h3>
        <div className="fr">
          <Campo etiqueta="Precio" id="fp" type="number" min="0.01" step="0.01" {...campo('precio')} />
          <Campo etiqueta="Stock" id="fs" type="number" min="0" step="1" {...campo('stock')} />
          <Campo etiqueta="Stock mínimo (alerta)" id="fm" type="number" min="0" step="1" {...campo('stock_minimo')} />
        </div>
        <h3>Público objetivo</h3>
        <div className="fr">
          <Campo etiqueta="Edad mínima" id="fa" type="number" min="0" max="120" {...campo('edad_minima')} />
          <Campo etiqueta="Edad máxima (vacío = sin límite)" id="fb" type="number" min="0" max="120" {...campo('edad_maxima')} />
        </div>
        <h3>Estado</h3>
        <span className="ch ia">Borrador</span> <small className="mu">Pasará a «Pendiente de revisión» cuando lo envíes al administrador.</small>
        <p className="fe" role="alert">{accion.error}</p>
      </div>
      <div className="ac">
        <Boton disabled={accion.ocupado} onClick={() => guardar(false)}>Guardar borrador</Boton>
        <Boton variante="g" disabled={accion.ocupado} onClick={() => guardar(true)}>Enviar a revisión</Boton>
      </div>
    </>
  )
}
