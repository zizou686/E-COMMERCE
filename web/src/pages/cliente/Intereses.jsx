import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { categorias, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Check, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
const MAX = 6 // Contrato existente de InteresesIn.
export default function Intereses() {
  const { usuario, recargar } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const bienvenida = params.get('bienvenida') === '1'
  const cats = useApi(() => categorias.listar(), [])
  const inicial = usuario.intereses.map((c) => c.id_categoria)
  const [sel, setSel] = useState(inicial)
  const accion = useAccion()
  const confirmar = useConfirmacionCliente()
  const alternar = (id) => setSel((actual) => actual.includes(id) ? actual.filter((x) => x !== id) : actual.length < MAX ? [...actual, id] : actual)
  const guardar = async () => {
    if (!sel.length || sel.length > MAX) return accion.setError('Elige entre uno y seis intereses.')
    if (await accion.ejecutar(() => usuarios.intereses(sel), 'Preferencias guardadas')) { await recargar(); navigate('/tienda') }
  }
  const cancelar = async () => {
    const cambios = sel.length !== inicial.length || sel.some((id) => !inicial.includes(id))
    if (cambios && !await confirmar({ titulo: '¿Salir sin guardar?', aceptar: 'Sí, salir', detalle: <p>¿Prefieres elegir tus intereses más tarde?</p> })) return
    navigate('/tienda')
  }
  return <div className="cd"><div className="pn" style={{ minHeight: 0 }}>
    <h1>¿Qué te gusta?</h1><p>Elige los tipos de productos que te interesan. Los usaremos para mostrarte sugerencias, pero podrás buscar cualquier artículo de la tienda.</p>
    <p role="status"><b>{sel.length} de {MAX} intereses seleccionados.</b> {sel.length === MAX ? 'Quita uno si quieres elegir otro.' : 'Puedes elegir hasta seis.'}</p>
    <Carga estado={cats}>{(lista) => <><div className="cliente-intereses" role="group" aria-label="Intereses disponibles">{lista.map((c) => <button key={c.id_categoria} type="button" className="chp" aria-pressed={sel.includes(c.id_categoria)} disabled={accion.ocupado || (sel.length >= MAX && !sel.includes(c.id_categoria))} onClick={() => alternar(c.id_categoria)}>{sel.includes(c.id_categoria) && <Check />}{c.nombre}</button>)}</div>{!lista.length && <p>Aún no hay categorías disponibles. Puedes volver a la tienda e intentar más tarde.</p>}</>}</Carga>
    <p className="fe" role="alert">{accion.error}</p><div className="ac"><Boton disabled={accion.ocupado} onClick={cancelar}>{bienvenida ? 'Ir al inicio sin guardar' : 'Cancelar'}</Boton><Boton variante="g" disabled={accion.ocupado || !sel.length || cats.cargando || !!cats.error} onClick={guardar}>{accion.ocupado ? 'Guardando…' : bienvenida ? 'Guardar e ir al inicio' : 'Guardar cambios'}</Boton></div>
  </div></div>
}
