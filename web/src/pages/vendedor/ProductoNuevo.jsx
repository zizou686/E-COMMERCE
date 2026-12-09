import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { categorias as apiCategorias, productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { atributosError, Boton, Campo, Carga, Check, Encabezado, useAccion } from '../../components/ui'
import { imagenSegura } from '../../utils/formato'

export default function ProductoNuevo() {
  const navigate = useNavigate()
  const cats = useApi(() => apiCategorias.listar(), [])
  const accion = useAccion()
  const [f, setF] = useState({ nombre: '', descripcion: '', precio: '', stock: '', stock_minimo: '5', edad_minima: '0', edad_maxima: '', etiquetas: '', imagenes: '' })
  const [sel, setSel] = useState([])
  const [errores, setErrores] = useState({}) // { idCampo: mensaje }
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })
  const alternar = (idc) => setSel(sel.includes(idc) ? sel.filter((x) => x !== idc) : [...sel, idc])

  const guardar = async (enviarRevision) => {
    const precio = Number(f.precio)
    const stock = parseInt(f.stock, 10)
    const urls = f.imagenes.split('\n').map((x) => x.trim()).filter(Boolean)
    const emin = f.edad_minima === '' ? null : parseInt(f.edad_minima, 10)
    const emax = f.edad_maxima === '' ? null : parseInt(f.edad_maxima, 10)
    // Validación por campo: cada error se muestra junto a su campo (antes había un solo mensaje al final).
    const e = {}
    if (!f.nombre.trim()) e.fn = 'Escribe el nombre del producto.'
    if (enviarRevision && !f.descripcion.trim()) e.fd = 'Escribe una descripción para enviarlo a revisión.'
    if (enviarRevision && !sel.length) e.fc = 'Elige al menos una categoría para enviarlo a revisión.'
    if (urls.some((u) => !imagenSegura(u))) e.fi = 'Cada imagen debe ser una dirección que empiece con https://'
    if (!(precio > 0)) e.fp = 'Escribe un precio mayor a 0.'
    if (f.stock === '' || !(stock >= 0)) e.fs = 'Escribe el stock (0 o más).'
    if (emin != null && emax != null && emin > emax) e.fb = 'Debe ser mayor o igual que la edad mínima.'
    setErrores(e)
    const ids = Object.keys(e)
    if (ids.length) {
      accion.setError(`Revisa ${ids.length === 1 ? 'el campo marcado' : `los ${ids.length} campos marcados`} antes de continuar.`)
      // Lleva el foco al primer campo con error, en el orden del formulario.
      const primero = ['fn', 'fd', 'fc', 'fi', 'fp', 'fs', 'fb'].find((k) => e[k])
      setTimeout(() => (primero === 'fc' ? document.querySelector('#fc .chp') : document.getElementById(primero))?.focus(), 0)
      return
    }
    accion.setError('')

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
        <p className="sub" style={{ margin: '0 0 12px' }}>Los campos con <span aria-hidden="true">*</span> son obligatorios para guardar; descripción y categoría se piden al enviar a revisión.</p>
        <h2 className="sec" style={{ marginTop: 0 }}>Información general</h2>
        <Campo etiqueta="Nombre" id="fn" maxLength={150} obligatorio error={errores.fn} {...campo('nombre')} />
        <Campo etiqueta="Descripción" id="fd" error={errores.fd}>
          <textarea className="ta" id="fd" rows={3} maxLength={2000} style={{ margin: 0 }} {...atributosError('fd', errores.fd)} {...campo('descripcion')} />
        </Campo>
        <fieldset className="fs" id="fc" {...atributosError('fc', errores.fc)}>
          <legend className="lbl" style={{ marginTop: 0 }}>Categorías</legend>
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
          {errores.fc && <p className="fe ce" id="fc-e">{errores.fc}</p>}
        </fieldset>
        <Campo etiqueta="Etiquetas (separadas por comas)" id="ft" maxLength={300} {...campo('etiquetas')} />
        <Campo etiqueta="Imágenes (una URL https:// por línea)" id="fi" error={errores.fi}>
          <textarea className="ta" id="fi" rows={2} maxLength={3000} style={{ margin: 0 }} {...atributosError('fi', errores.fi)} {...campo('imagenes')} />
        </Campo>
        <h2 className="sec">Precio e inventario</h2>
        <div className="fr">
          <Campo etiqueta="Precio" id="fp" type="number" min="0.01" step="0.01" obligatorio error={errores.fp} {...campo('precio')} />
          <Campo etiqueta="Stock" id="fs" type="number" min="0" step="1" obligatorio error={errores.fs} {...campo('stock')} />
          <Campo etiqueta="Stock mínimo (alerta)" id="fm" type="number" min="0" step="1" {...campo('stock_minimo')} />
        </div>
        <h2 className="sec">Público objetivo</h2>
        <div className="fr">
          <Campo etiqueta="Edad mínima" id="fa" type="number" min="0" max="120" {...campo('edad_minima')} />
          <Campo etiqueta="Edad máxima (vacío = sin límite)" id="fb" type="number" min="0" max="120" error={errores.fb} {...campo('edad_maxima')} />
        </div>
        <h2 className="sec">Estado</h2>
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
