import { useState } from 'react'
import { usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Campo, Carga, Chip, Encabezado, Panel, useAccion } from '../../components/ui'

const VACIA = { nombre_direccion: '', calle: '', numero_exterior: '', colonia: '', municipio: '', estado: '', codigo_postal: '', es_principal: false }

export const textoDireccion = (d) =>
  [d.calle, d.numero_exterior, d.colonia, d.municipio, d.estado, `C.P. ${d.codigo_postal}`].filter(Boolean).join(', ')

/** Formulario de dirección reutilizable (también lo usa la pantalla de pago). */
export function FormDireccion({ alGuardar, alCancelar }) {
  const [f, setF] = useState(VACIA)
  const accion = useAccion()
  const campo = (k, max) => ({ value: f[k], maxLength: max, onChange: (e) => setF({ ...f, [k]: e.target.value }) })

  const guardar = async (e) => {
    e.preventDefault()
    if (!f.calle.trim() || !f.municipio.trim() || !f.estado.trim()) return accion.setError('Completa calle, municipio y estado.')
    if (!/^\d{5}$/.test(f.codigo_postal)) return accion.setError('El código postal debe tener 5 dígitos.')
    const limpio = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]))
    const d = await accion.ejecutar(() => usuarios.crearDireccion(limpio), 'Dirección guardada')
    if (d) {
      setF(VACIA)
      alGuardar(d)
    }
  }

  return (
    <form onSubmit={guardar} noValidate>
      <Campo etiqueta="Nombre (ej. Casa, Oficina)" id="dn" {...campo('nombre_direccion', 60)} />
      <div className="fr">
        <Campo etiqueta="Calle *" id="dc" autoComplete="address-line1" {...campo('calle', 150)} />
        <Campo etiqueta="Número" id="dnum" {...campo('numero_exterior', 20)} />
      </div>
      <div className="fr">
        <Campo etiqueta="Colonia" id="dcol" {...campo('colonia', 100)} />
        <Campo etiqueta="Municipio / Ciudad *" id="dm" autoComplete="address-level2" {...campo('municipio', 100)} />
      </div>
      <div className="fr">
        <Campo etiqueta="Estado *" id="de" autoComplete="address-level1" {...campo('estado', 100)} />
        <Campo etiqueta="C.P. *" id="dcp" inputMode="numeric" autoComplete="postal-code" {...campo('codigo_postal', 5)} />
      </div>
      <label style={{ fontSize: 13 }}>
        <input type="checkbox" checked={f.es_principal} onChange={(e) => setF({ ...f, es_principal: e.target.checked })} /> Usar como principal
      </label>
      <p className="fe" role="alert">{accion.error}</p>
      <div className="ac" style={{ justifyContent: 'flex-start' }}>
        <button type="submit" className="b g" disabled={accion.ocupado}>Guardar dirección</button>
        {alCancelar && <Boton onClick={alCancelar}>Cancelar</Boton>}
      </div>
    </form>
  )
}

export default function Direcciones({ titulo = 'Direcciones de envío', subtitulo }) {
  const lista = useApi(() => usuarios.direcciones(), [])
  const [nueva, setNueva] = useState(false)
  const accion = useAccion()

  const borrar = async (d) => {
    if (!window.confirm('¿Eliminar esta dirección?')) return
    if (await accion.ejecutar(() => usuarios.borrarDireccion(d.id_direccion), 'Dirección eliminada')) lista.recargar()
  }

  return (
    <div className="cd">
      <Encabezado titulo={titulo} subtitulo={subtitulo}>
        {!nueva && <Boton variante="g" onClick={() => setNueva(true)}>Agregar dirección</Boton>}
      </Encabezado>
      {accion.error && <div className="bn" role="alert">{accion.error}</div>}
      {nueva && (
        <Panel style={{ minHeight: 0, marginBottom: 16 }}>
          <FormDireccion alGuardar={() => (setNueva(false), lista.recargar())} alCancelar={() => setNueva(false)} />
        </Panel>
      )}
      <Carga estado={lista}>
        {(dirs) =>
          dirs.length ? (
            dirs.map((d) => (
              <div key={d.id_direccion} className="oc">
                <div>
                  <b>{d.nombre_direccion || 'Dirección'}</b> {d.es_principal && <Chip tipo="in">Principal</Chip>}
                  <p className="sub" style={{ margin: '8px 0 0' }}>{textoDireccion(d)}</p>
                </div>
                <Boton variante="r" disabled={accion.ocupado} onClick={() => borrar(d)}>Eliminar</Boton>
              </div>
            ))
          ) : (
            <p className="em">Aún no tienes direcciones registradas.</p>
          )
        }
      </Carga>
    </div>
  )
}
