import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { usuarios } from '../../api/endpoints'
import { Boton, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
import { NOMBRE_PERFIL, OPCIONES, perfilPorEdad, preferenciasPorEdad, preferenciasValidas } from '../../utils/adaptacion'
const GRUPOS = [
  ['tamano_letra', 'Tamaño de letra', [['s', 'Pequeña'], ['m', 'Mediana'], ['l', 'Grande']]],
  ['botones', 'Tamaño de botones', [['n', 'Normal'], ['g', 'Grande']]],
  ['contraste', 'Colores de la tienda', [['st', 'Estándar'], ['hc', 'Alto contraste'], ['wm', 'Cálido']]],
  ['densidad', 'Espacio entre productos', [['baja', 'Amplio'], ['media', 'Normal']]],
  ['productos_por_pagina', 'Productos por página', [[6, '6'], [8, '8'], [18, '18'], [24, '24']]],
  ['info_tarjeta', 'Información en cada producto', [['basica', 'Esencial'], ['completa', 'Completa']]],
  ['guia_compra', 'Ayuda durante la navegación', [['alta', 'Siempre visible'], ['media', 'A petición'], ['minima', 'Discreta']]],
]
const EJEMPLOS = [['📚', 'Libro', '$180'], ['🎒', 'Mochila', '$350'], ['☕', 'Taza', '$90'], ['💡', 'Lámpara', '$320'], ['🧩', 'Rompecabezas', '$220'], ['✏️', 'Lápices', '$55']]
function VistaPrevia({ p }) {
  return <section className="pn vista-previa" aria-labelledby="titulo-muestra">
    <h2 id="titulo-muestra" style={{ marginTop: 0 }}>Así se verá tu tienda</h2>
    <p className="sub" style={{ marginTop: 4 }}>Ejemplo visual. Cambia las opciones y observa el resultado antes de guardar.</p>
    <div className="muestra-tienda" data-letra={p.tamano_letra} data-botones={p.botones} data-contraste={p.contraste} data-densidad={p.densidad}>
      <b style={{ fontSize: '1.15em' }}>Ecommerce · Catálogo</b>
      {p.guia_compra === 'alta' ? <p>Elige un producto para conocer su precio y detalles.</p> : <small style={{ display: 'block', marginTop: 6 }}>{p.guia_compra === 'media' ? 'ⓘ ¿Qué puedo hacer aquí?' : 'ⓘ Ayuda'}</small>}
      <div className="muestra-grid">{EJEMPLOS.map(([icono, nombre, precio]) => <div className="muestra-producto" key={nombre}><span aria-hidden="true" className="muestra-imagen">{icono}</span><b>{nombre}</b>{p.info_tarjeta === 'completa' && <small>Tienda de ejemplo · Categoría general</small>}<small>Disponible</small><b>{precio}</b><span className="muestra-boton">Ver producto</span></div>)}</div>
      <small>{p.productos_por_pagina} productos por página · Se muestran 6 ejemplos.</small>
    </div>
    <p style={{ marginBottom: 0 }}>La vista previa no agrega productos al carrito ni guarda cambios.</p>
  </section>
}
export default function Accesibilidad() {
  const { usuario, setUsuario } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const bienvenida = params.get('bienvenida') === '1'
  const [edad, setEdad] = useState(usuario.edad ?? '')
  const inicial = preferenciasValidas(usuario.preferencias_interfaz)
  const [manual, setManual] = useState(() => inicial)
  const accion = useAccion()
  const confirmar = useConfirmacionCliente()
  const n = Number(edad)
  const valida = edad !== '' && Number.isInteger(n) && n >= 1 && n <= 120
  const p = { ...preferenciasPorEdad(valida ? n : usuario.edad), ...manual }
  const elegir = (k, v) => setManual((actual) => ({ ...actual, [k]: v }))
  const restablecer = () => setManual({})
  const cancelar = async () => {
    const cambios = String(edad) !== String(usuario.edad ?? '') || Object.keys(OPCIONES).some((k) => manual[k] !== inicial[k])
    if (cambios && !await confirmar({ titulo: '¿Salir sin guardar?', aceptar: 'Sí, salir', detalle: <p>¿Quieres volver a la tienda con tus ajustes actuales?</p> })) return
    navigate('/tienda')
  }
  const guardar = async () => {
    if (!valida) { accion.setError('Escribe una edad entre 1 y 120 años.'); document.getElementById('ea')?.focus(); return }
    // El PATCH fusiona claves. null desactiva una personalización anterior sin modificar claves ajenas.
    const cambios = Object.fromEntries(Object.keys(OPCIONES).filter((k) => manual[k] !== inicial[k]).map((k) => [k, manual[k] ?? null]))
    const ok = await accion.ejecutar(async () => {
      if (Object.keys(cambios).length) await usuarios.preferencias(cambios)
      setUsuario(await usuarios.actualizarYo({ edad: n }))
    }, bienvenida ? null : 'Ajustes guardados')
    if (ok) navigate(bienvenida ? '/tienda/intereses?bienvenida=1' : '/tienda')
  }
  return <div className="cliente-preferencias">
    <section className="pn">
      <h1>Personaliza tu tienda</h1><p>Elige cómo quieres leer y navegar. Te sugerimos unos ajustes según tu edad, pero tú decides cómo se verá la tienda.</p>
      <div className="fg"><label htmlFor="ea">Tu edad</label><input className="fi" id="ea" type="number" min="1" max="120" value={edad} onChange={(e) => setEdad(e.target.value)} disabled={accion.ocupado} style={{ maxWidth: 160 }} /><small className="mu" role="status">{valida ? `Ajuste sugerido: ${NOMBRE_PERFIL[perfilPorEdad(n)]}.` : 'Escribe tu edad para ver los ajustes sugeridos.'}</small></div>
      {GRUPOS.map(([k, titulo, opciones]) => <div key={k}><p className="lbl">{titulo}</p><div className="seg" role="group" aria-label={titulo}>{opciones.map(([v, t]) => <Boton key={v} variante={p[k] === v ? 'g' : 't'} aria-pressed={p[k] === v} disabled={accion.ocupado} onClick={() => elegir(k, v)}>{t}</Boton>)}</div></div>)}
      <p>Los ajustes se aplicarán a toda la tienda cuando los guardes.</p><Boton disabled={accion.ocupado} onClick={restablecer}>Usar ajustes sugeridos por mi edad</Boton>
      <p className="fe" role="alert">{accion.error}</p><div className="ac"><Boton disabled={accion.ocupado} onClick={cancelar}>Cancelar</Boton><Boton variante="g" disabled={accion.ocupado} onClick={guardar}>{accion.ocupado ? 'Guardando…' : bienvenida ? 'Guardar y continuar' : 'Guardar cambios'}</Boton></div>
    </section><VistaPrevia p={p} />
  </div>
}
