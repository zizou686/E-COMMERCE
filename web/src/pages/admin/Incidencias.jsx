import { useState } from 'react'
import { incidencias } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FiltroEstado } from './Pedidos'
import { fecha, fechaHora, textoEstado } from '../../utils/formato'

const ACCIONES = [
  ['NOTIFICAR_VENDEDOR', 'Notificar al vendedor'],
  ['PRORROGA', 'Dar prórroga al vendedor'],
  ['CANCELAR_PEDIDO', 'Cancelar el pedido (repone stock)'],
  ['REGISTRAR', 'Solo registrar la resolución'],
]
const TIPO = { INCUMPLIMIENTO_ENVIO: 'Incumplimiento de envío', ERROR_INTEGRACION: 'Error con paquetería', DEMORA_PREPARACION: 'Demora en preparación' }

export default function Incidencias() {
  const [estado, setEstado] = useState('ABIERTA')
  const [sel, setSel] = useState(null)
  const [form, setForm] = useState({ accion: 'NOTIFICAR_VENDEDOR', resolucion: '', horas_prorroga: 24 })
  const lista = useApi(() => incidencias.listar({ estado, limit: 200 }), [estado])
  const accion = useAccion()

  const abrir = (i) => {
    setSel(i)
    setForm({ accion: 'NOTIFICAR_VENDEDOR', resolucion: '', horas_prorroga: 24 })
    accion.setError('')
  }

  const resolver = async () => {
    if (!form.resolucion.trim()) return accion.setError('Escribe un resumen de la resolución.')
    const datos = { accion: form.accion, resolucion: form.resolucion.trim() }
    if (form.accion === 'PRORROGA') datos.horas_prorroga = Number(form.horas_prorroga)
    if (await accion.ejecutar(() => incidencias.resolver(sel.id_incidencia, datos), 'Incidencia resuelta')) {
      setSel(null)
      lista.recargar()
    }
  }

  return (
    <>
      <Encabezado titulo="Incidencias">
        <FiltroEstado valor={estado} alCambiar={setEstado} estados={['ABIERTA', 'RESUELTA']} texto={textoEstado} />
      </Encabezado>
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(i) => i.id_incidencia}
              alClic={abrir}
              columnas={[
                { titulo: 'Pedido', celda: (i) => '#' + i.id_pedido },
                { titulo: 'Vendedor', celda: (i) => i.contexto?.tienda ?? '—' },
                { titulo: 'Tipo', celda: (i) => TIPO[i.tipo] ?? i.tipo },
                { titulo: 'Fecha límite', celda: (i) => fecha(i.contexto?.fecha_limite_envio) },
                {
                  titulo: 'Vencido',
                  celda: (i) => i.contexto?.horas_desde_vencimiento != null && <Chip tipo="bad">{Math.round(i.contexto.horas_desde_vencimiento)} h</Chip>,
                },
                { titulo: 'Estado pedido', celda: (i) => <Chip estado={i.contexto?.estado_pedido} /> },
                { titulo: 'Detalle', celda: () => <Boton>Ver</Boton> },
              ]}
            />
          )}
        </Carga>
      </Panel>

      <Modal abierto={!!sel} alCerrar={() => setSel(null)} titulo="Reporte de incidencia">
        {sel && (
          <>
            <p>
              Pedido #{sel.id_pedido} · {sel.contexto?.tienda} · {TIPO[sel.tipo] ?? sel.tipo} · creada {fechaHora(sel.fecha_creacion)}
            </p>
            <h3 style={{ fontSize: 14 }}>Motivo</h3>
            <div className="bx" style={{ marginBottom: 14 }}>{sel.descripcion}</div>
            {sel.estado === 'RESUELTA' ? (
              <>
                <p>Resuelta el {fechaHora(sel.fecha_resolucion)} · Acción: {sel.accion_resolucion}</p>
                <div className="bx">{sel.resolucion}</div>
                <div className="ac"><Boton variante="gy" onClick={() => setSel(null)}>Cerrar</Boton></div>
              </>
            ) : (
              <>
                <fieldset className="fs">
                  <legend>Acción</legend>
                  {ACCIONES.map(([v, t]) => (
                    <label key={v} style={{ display: 'block', marginBottom: 6 }}>
                      <input type="radio" name="acc" value={v} checked={form.accion === v} onChange={() => setForm({ ...form, accion: v })} /> {t}
                    </label>
                  ))}
                </fieldset>
                {form.accion === 'PRORROGA' && (
                  <div className="fg">
                    <label htmlFor="hp">Horas de prórroga</label>
                    <input className="fi" id="hp" type="number" min="1" max="720" value={form.horas_prorroga}
                           onChange={(e) => setForm({ ...form, horas_prorroga: e.target.value })} style={{ maxWidth: 140 }} />
                  </div>
                )}
                <label htmlFor="mx">Breve resumen de la resolución</label>
                <textarea className="ta" id="mx" rows={4} maxLength={500} value={form.resolucion}
                          onChange={(e) => setForm({ ...form, resolucion: e.target.value })} />
                <p className="er" role="alert">{accion.error}</p>
                <div className="ac">
                  <Boton variante="gy" onClick={() => setSel(null)}>Cancelar</Boton>
                  <Boton variante="g" disabled={accion.ocupado} onClick={resolver}>Resolver</Boton>
                </div>
              </>
            )}
          </>
        )}
      </Modal>
    </>
  )
}
