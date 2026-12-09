import { useState } from 'react'
import { productos, vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Avatar, Boton, Campo, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FiltroEstado } from './Pedidos'
import { DialogoSuspension } from './Clientes'
import { dinero, iniciales, textoEstado } from '../../utils/formato'

const VACIO = { nombre: '', apellidos: '', correo: '', contrasena: '', edad: '', nombre_tienda: '', descripcion: '' }

function DetalleVendedor({ v }) {
  const datos = useApi(async () => {
    const [est, prods] = await Promise.all([vendedores.estadisticas(v.id_vendedor), productos.listar({ id_vendedor: v.id_vendedor, limit: 200 })])
    return { est, prods }
  }, [v.id_vendedor])
  return (
    <Carga estado={datos}>
      {({ est, prods }) => (
        <>
          <div className="sx">
            <div><b>Pedidos</b><div className="bx">{est.numero_pedidos}</div></div>
            <div><b>Ventas</b><div className="bx">{dinero(est.ventas_realizadas)}</div></div>
            <div><b>Incumplimientos</b><div className="bx" style={{ color: est.incumplimientos_envio ? 'var(--rt)' : undefined }}>{est.incumplimientos_envio}</div></div>
          </div>
          <h3>Lista de productos</h3>
          {prods.length ? (
            <ul>{prods.map((p) => <li key={p.id_producto}>{p.nombre} — <Chip estado={p.estado} /></li>)}</ul>
          ) : (
            <p className="em" style={{ padding: 0 }}>Sin productos.</p>
          )}
        </>
      )}
    </Carga>
  )
}

export default function Vendedores() {
  const [estado, setEstado] = useState('')
  const [ver, setVer] = useState(null)
  const [suspender, setSuspender] = useState(null)
  const [alta, setAlta] = useState(false)
  const [f, setF] = useState(VACIO)
  const lista = useApi(() => vendedores.listar({ estado, limit: 200 }), [estado])
  const accion = useAccion()
  const campo = (k) => ({ value: f[k], onChange: (e) => setF({ ...f, [k]: e.target.value }) })

  const cambiar = async (v, nuevo) => {
    const ok = await accion.ejecutar(() => vendedores.cambiarEstado(v.id_vendedor, nuevo), nuevo === 'ACTIVO' ? 'Vendedor activado' : `Vendedor ${textoEstado(nuevo).toLowerCase()}`)
    if (ok) {
      setSuspender(null)
      setVer(null)
      lista.recargar()
    }
  }

  const crear = async (e) => {
    e.preventDefault()
    if (!f.nombre.trim() || !f.correo.trim() || !f.nombre_tienda.trim()) return accion.setError('Completa nombre, correo y nombre de la tienda.')
    if (f.contrasena.length < 8) return accion.setError('La contraseña inicial debe tener al menos 8 caracteres.')
    const datos = {
      nombre: f.nombre.trim(), apellidos: f.apellidos.trim() || null, correo: f.correo.trim(), contrasena: f.contrasena,
      edad: f.edad ? Number(f.edad) : null, nombre_tienda: f.nombre_tienda.trim(), descripcion: f.descripcion.trim() || null,
    }
    if (await accion.ejecutar(() => vendedores.crear(datos), 'Vendedor dado de alta')) {
      setAlta(false)
      setF(VACIO)
      lista.recargar()
    }
  }

  return (
    <>
      <Encabezado titulo="Gestión de vendedores">
        <Boton variante="g" onClick={() => (setAlta(true), accion.setError(''))}>Dar de alta vendedor</Boton>
        <FiltroEstado valor={estado} alCambiar={setEstado} estados={['ACTIVO', 'SUSPENDIDO', 'INACTIVO']} texto={textoEstado} />
      </Encabezado>
      {accion.error && !suspender && !alta && <div className="bn" role="alert">{accion.error}</div>}
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(v) => v.id_vendedor}
              alClic={setVer}
              columnas={[
                { titulo: 'Foto', celda: (v) => <Avatar texto={iniciales(v.nombre_tienda)} /> },
                { titulo: 'Tienda', celda: (v) => <button className="ln">{v.nombre_tienda}</button> },
                { titulo: 'Correo', celda: (v) => v.correo },
                { titulo: 'Estado', celda: (v) => <Chip estado={v.estado} /> },
                {
                  titulo: 'Acción',
                  celda: (v) =>
                    v.estado === 'ACTIVO' ? (
                      <Boton variante="r" onClick={(e) => (e.stopPropagation(), accion.setError(''), setSuspender(v))}>Suspender</Boton>
                    ) : (
                      <Boton variante="g" disabled={accion.ocupado} onClick={(e) => (e.stopPropagation(), cambiar(v, 'ACTIVO'))}>Activar</Boton>
                    ),
                },
              ]}
            />
          )}
        </Carga>
      </Panel>

      <Modal abierto={!!ver} alCerrar={() => setVer(null)} titulo="Detalle del vendedor">
        {ver && (
          <>
            <div className="dh">
              <Avatar texto={iniciales(ver.nombre_tienda)} />
              <div><div className="n">{ver.nombre_tienda}</div>{ver.correo}</div>
              <div className="r2"><Chip estado={ver.estado} /></div>
            </div>
            <h3>Descripción del vendedor</h3>
            <div className="bx">{ver.descripcion || 'Sin descripción.'}</div>
            <DetalleVendedor v={ver} />
            <div className="ac"><Boton variante="gy" onClick={() => setVer(null)}>Cerrar</Boton></div>
          </>
        )}
      </Modal>

      <DialogoSuspension
        key={suspender?.id_vendedor}
        objetivo={suspender}
        nombre={`Vendedor: ${suspender?.nombre_tienda ?? ''}`}
        alCerrar={() => setSuspender(null)}
        alConfirmar={(nuevo) => cambiar(suspender, nuevo)}
        accion={accion}
      />

      <Modal abierto={alta} alCerrar={() => setAlta(false)} titulo="Alta de vendedor">
        <form onSubmit={crear} noValidate>
          <div className="fr">
            <Campo etiqueta="Nombre *" id="vn" maxLength={100} autoComplete="off" {...campo('nombre')} />
            <Campo etiqueta="Apellidos" id="va" maxLength={100} autoComplete="off" {...campo('apellidos')} />
          </div>
          <div className="fr">
            <Campo etiqueta="Correo *" id="vc" type="email" maxLength={150} autoComplete="off" {...campo('correo')} />
            <Campo etiqueta="Edad" id="ve" type="number" min="18" max="120" {...campo('edad')} />
          </div>
          <Campo etiqueta="Contraseña inicial * (mín. 8)" id="vp" type="password" autoComplete="new-password" maxLength={128} {...campo('contrasena')} />
          <Campo etiqueta="Nombre de la tienda *" id="vt" maxLength={120} {...campo('nombre_tienda')} />
          <Campo etiqueta="Descripción" id="vd">
            <textarea className="ta" id="vd" rows={3} maxLength={1000} style={{ margin: 0 }} {...campo('descripcion')} />
          </Campo>
          <p className="er" role="alert">{accion.error}</p>
          <div className="ac">
            <Boton variante="gy" onClick={() => setAlta(false)}>Cancelar</Boton>
            <button type="submit" className="b g" disabled={accion.ocupado}>Dar de alta</button>
          </div>
        </form>
      </Modal>
    </>
  )
}
