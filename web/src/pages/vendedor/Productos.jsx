import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, Panel, Tabla, useAccion } from '../../components/ui'
import { dinero } from '../../utils/formato'

export default function Productos() {
  const { usuario } = useAuth()
  const idV = usuario.vendedor?.id_vendedor
  const navigate = useNavigate()
  const lista = useApi(() => productos.listar({ id_vendedor: idV, limit: 200 }), [idV])
  const accion = useAccion()

  const cambiar = async (p, estado, msg) => {
    if (await accion.ejecutar(() => productos.cambiarEstado(p.id_producto, estado), msg)) lista.recargar()
  }

  const acciones = (p) => {
    if (p.estado === 'BORRADOR' || p.estado === 'RECHAZADO')
      return <Boton variante="g" disabled={accion.ocupado} onClick={() => cambiar(p, 'PENDIENTE_REVISION', 'Producto enviado a revisión')}>Enviar a revisión</Boton>
    if (p.estado === 'ACTIVO' || p.estado === 'AGOTADO')
      return <Boton variante="r" disabled={accion.ocupado} onClick={() => cambiar(p, 'INACTIVO', 'Producto desactivado')}>Desactivar</Boton>
    if (p.estado === 'INACTIVO')
      return <Boton disabled={accion.ocupado} onClick={() => cambiar(p, 'ACTIVO', 'Producto reactivado')}>Reactivar</Boton>
    return null
  }

  return (
    <>
      <Encabezado titulo="Productos">
        <Boton variante="g" onClick={() => navigate('/vendedor/productos/nuevo')}>Agregar producto</Boton>
      </Encabezado>
      {accion.error && <div className="bn" role="alert">{accion.error}</div>}
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(p) => p.id_producto}
              vacio="Aún no tienes productos. Usa «Agregar producto»."
              columnas={[
                {
                  titulo: 'Producto',
                  celda: (p) => (
                    <>
                      {p.nombre}
                      {p.estado === 'RECHAZADO' && p.motivo_rechazo && <small className="mu">Motivo: {p.motivo_rechazo}</small>}
                    </>
                  ),
                },
                { titulo: 'Categoría', celda: (p) => p.categorias.map((c) => c.nombre).join(', ') || '—' },
                { titulo: 'Precio', celda: (p) => dinero(p.precio) },
                { titulo: 'Stock', celda: (p) => p.stock },
                { titulo: 'Estado', celda: (p) => <Chip estado={p.estado} /> },
                { titulo: 'Acción', celda: acciones },
              ]}
            />
          )}
        </Carga>
      </Panel>
    </>
  )
}
