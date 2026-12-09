import { useState } from 'react'
import { productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FichaProducto, rangoEdad } from '../../components/Producto'
import { FiltroEstado } from './Pedidos'
import { textoEstado } from '../../utils/formato'

const ESTADOS = ['PENDIENTE_REVISION', 'ACTIVO', 'AGOTADO', 'INACTIVO', 'RECHAZADO', 'BORRADOR']

export default function Productos() {
  const [estado, setEstado] = useState('PENDIENTE_REVISION')
  const [ver, setVer] = useState(null) // producto en detalle
  const [rechazar, setRechazar] = useState(null) // producto a rechazar
  const [motivo, setMotivo] = useState('')
  const lista = useApi(() => productos.listar({ estado, limit: 200 }), [estado])
  const accion = useAccion()

  const cambiar = async (p, nuevo, motivoRechazo) => {
    const ok = await accion.ejecutar(
      () => productos.cambiarEstado(p.id_producto, nuevo, motivoRechazo),
      nuevo === 'RECHAZADO' ? 'Producto rechazado' : nuevo === 'ACTIVO' ? 'Producto aprobado' : 'Producto desactivado',
    )
    if (ok) {
      setVer(null)
      setRechazar(null)
      setMotivo('')
      lista.recargar()
    }
  }

  const acciones = (p) => {
    if (p.estado === 'PENDIENTE_REVISION')
      return (
        <>
          <Boton variante="g" disabled={accion.ocupado} onClick={(e) => (e.stopPropagation(), cambiar(p, 'ACTIVO'))}>Aprobar</Boton>
          <Boton variante="r" onClick={(e) => (e.stopPropagation(), setRechazar(p), accion.setError(''))}>Rechazar</Boton>
        </>
      )
    if (p.estado === 'ACTIVO' || p.estado === 'AGOTADO')
      return <Boton variante="r" disabled={accion.ocupado} onClick={(e) => (e.stopPropagation(), cambiar(p, 'INACTIVO'))}>Desactivar</Boton>
    if (p.estado === 'INACTIVO')
      return <Boton variante="g" disabled={accion.ocupado} onClick={(e) => (e.stopPropagation(), cambiar(p, 'ACTIVO'))}>Reactivar</Boton>
    return null
  }

  return (
    <>
      <Encabezado titulo="Revisión de productos" subtitulo={`Estado: ${estado ? textoEstado(estado) : 'Todos'}`}>
        <FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={textoEstado} />
      </Encabezado>
      {accion.error && !rechazar && <div className="bn" role="alert">{accion.error}</div>}
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(p) => p.id_producto}
              alClic={setVer}
              columnas={[
                { titulo: 'Producto', celda: (p) => <button className="ln">{p.nombre}</button> },
                { titulo: 'Vendedor', celda: (p) => p.nombre_tienda },
                { titulo: 'Categoría', celda: (p) => p.categorias.map((c) => c.nombre).join(', ') || '—' },
                { titulo: 'Edad', celda: rangoEdad },
                { titulo: 'Estado', celda: (p) => <Chip estado={p.estado} /> },
                { titulo: 'Acciones', celda: acciones },
              ]}
            />
          )}
        </Carga>
      </Panel>

      <Modal abierto={!!ver} alCerrar={() => setVer(null)} titulo="Revisión de producto">
        {ver && <FichaProducto p={ver} />}
        <div className="ac">
          <Boton variante="gy" onClick={() => setVer(null)}>Cerrar</Boton>
          {ver && acciones(ver)}
        </div>
      </Modal>

      <Modal abierto={!!rechazar} alCerrar={() => setRechazar(null)} titulo="Motivos de rechazo">
        <p>Producto: {rechazar?.nombre}</p>
        <label htmlFor="mx">Breve descripción de por qué se rechazó la venta del producto</label>
        <textarea className="ta" id="mx" rows={4} maxLength={1000} value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        <p className="er" role="alert">{accion.error}</p>
        <div className="ac">
          <Boton variante="gy" onClick={() => setRechazar(null)}>Cancelar</Boton>
          <Boton
            variante="g"
            disabled={accion.ocupado}
            onClick={() => (motivo.trim() ? cambiar(rechazar, 'RECHAZADO', motivo.trim()) : accion.setError('Escribe el motivo para continuar.'))}
          >
            Enviar
          </Boton>
        </div>
      </Modal>
    </>
  )
}
