import { useState } from 'react'
import { usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Avatar, Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FiltroEstado } from './Pedidos'
import { iniciales, nombreCompleto, textoEstado } from '../../utils/formato'
import { NOMBRE_PERFIL } from '../../utils/adaptacion'

const ESTADOS = ['ACTIVO', 'SUSPENDIDO', 'INACTIVO']

/** Diálogo compartido: suspender temporalmente o bloquear (INACTIVO) a un cliente o vendedor. */
export function DialogoSuspension({ objetivo, nombre, alCerrar, alConfirmar, accion }) {
  const [motivo, setMotivo] = useState('')
  return (
    <Modal abierto={!!objetivo} alCerrar={alCerrar} titulo="Motivo de suspensión">
      <p>{nombre}</p>
      <label htmlFor="ms">Describe el motivo</label>
      <textarea className="ta" id="ms" rows={3} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      <p className="mu" style={{ fontSize: 12 }}>El motivo queda como referencia para el equipo; el API registra solo el nuevo estado.</p>
      <p className="er" role="alert">{accion.error}</p>
      <div className="ac">
        <Boton variante="gy" onClick={alCerrar}>Cancelar</Boton>
        <Boton variante="y" disabled={accion.ocupado} onClick={() => (motivo.trim() ? alConfirmar('SUSPENDIDO') : accion.setError('Escribe el motivo para continuar.'))}>Temporal</Boton>
        <Boton variante="r" disabled={accion.ocupado} onClick={() => (motivo.trim() ? alConfirmar('INACTIVO') : accion.setError('Escribe el motivo para continuar.'))}>Bloquear</Boton>
      </div>
    </Modal>
  )
}

export default function Clientes() {
  const [estado, setEstado] = useState('')
  const [ver, setVer] = useState(null)
  const [suspender, setSuspender] = useState(null)
  const lista = useApi(() => usuarios.listar({ rol: 'COMPRADOR', estado, limit: 200 }), [estado])
  const accion = useAccion()

  const cambiar = async (u, nuevo) => {
    const ok = await accion.ejecutar(() => usuarios.cambiarEstado(u.id_usuario, nuevo), nuevo === 'ACTIVO' ? 'Cliente activado' : `Cliente ${textoEstado(nuevo).toLowerCase()}`)
    if (ok) {
      setSuspender(null)
      setVer(null)
      lista.recargar()
    }
  }

  return (
    <>
      <Encabezado titulo="Gestión de usuarios">
        <FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={textoEstado} />
      </Encabezado>
      {accion.error && !suspender && <div className="bn" role="alert">{accion.error}</div>}
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(u) => u.id_usuario}
              alClic={setVer}
              columnas={[
                { titulo: 'Foto', celda: (u) => <Avatar texto={iniciales(nombreCompleto(u))} /> },
                { titulo: 'Nombre', celda: (u) => <button className="ln">{nombreCompleto(u)}</button> },
                { titulo: 'Correo', celda: (u) => u.correo },
                { titulo: 'Edad', celda: (u) => u.edad ?? '—' },
                { titulo: 'Estado', celda: (u) => <Chip estado={u.estado} /> },
              ]}
            />
          )}
        </Carga>
      </Panel>

      <Modal abierto={!!ver} alCerrar={() => setVer(null)} titulo="Detalle del cliente">
        {ver && (
          <>
            <div className="dh">
              <Avatar texto={iniciales(nombreCompleto(ver))} />
              <div>
                <div className="n">{nombreCompleto(ver)}</div>
                {ver.correo}
              </div>
              <div className="r2"><Chip estado={ver.estado} /></div>
            </div>
            <div className="sx">
              <div><b>Edad</b><div className="bx">{ver.edad ?? '—'}</div></div>
              <div><b>Perfil de interfaz</b><div className="bx" style={{ fontSize: 16 }}>{NOMBRE_PERFIL[ver.perfil_adaptacion?.perfil] ?? ver.perfil_adaptacion?.perfil ?? '—'}</div></div>
            </div>
            <h3>Intereses</h3>
            {ver.intereses.map((c) => c.nombre).join(', ') || 'Sin intereses registrados.'}
            <div className="ac">
              <Boton variante="gy" onClick={() => setVer(null)}>Cerrar</Boton>
              {ver.estado === 'ACTIVO' ? (
                <Boton variante="r" onClick={() => (setSuspender(ver), accion.setError(''))}>Suspender</Boton>
              ) : (
                <Boton variante="g" disabled={accion.ocupado} onClick={() => cambiar(ver, 'ACTIVO')}>Activar</Boton>
              )}
            </div>
          </>
        )}
      </Modal>

      <DialogoSuspension
        key={suspender?.id_usuario}
        objetivo={suspender}
        nombre={`Cliente: ${nombreCompleto(suspender)}`}
        alCerrar={() => setSuspender(null)}
        alConfirmar={(nuevo) => cambiar(suspender, nuevo)}
        accion={accion}
      />
    </>
  )
}
