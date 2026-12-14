import { useState } from 'react'
import { pedidos, vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla } from '../../components/ui'
import { Historial, InfoPedido } from '../../components/Pedido'
import { dinero, fecha } from '../../utils/formato'

const ESTADOS = ['PENDIENTE_ENTREGA', 'EN_PREPARACION', 'LISTO_PARA_ENVIO', 'ENVIADO', 'ENTREGADO', 'CANCELADO']

export function FiltroEstado({ valor, alCambiar, estados, texto = (e) => e.toLowerCase().replaceAll('_', ' ') }) {
  return (
    <label className="sl">
      Estado
      <select value={valor} onChange={(e) => alCambiar(e.target.value)}>
        <option value="">Todos</option>
        {estados.map((e) => <option key={e} value={e}>{texto(e)}</option>)}
      </select>
    </label>
  )
}

function DetallePedido({ idPedido }) {
  const datos = useApi(async () => {
    const [p, h] = await Promise.all([pedidos.obtener(idPedido), pedidos.historial(idPedido)])
    return { p, h }
  }, [idPedido])
  return (
    <Carga estado={datos}>
      {({ p, h }) => (
        <>
          <p>
            Pedido #{p.id_pedido} · {p.tienda} · {dinero(p.total)} <Chip estado={p.estado} />
          </p>
          <InfoPedido pedido={p} />
          <h3>Historial</h3>
          <Historial historial={h} />
        </>
      )}
    </Carga>
  )
}

export default function Pedidos() {
  const [estado, setEstado] = useState('')
  const [ver, setVer] = useState(null)
  const lista = useApi(() => pedidos.listar({ estado, limit: 200 }), [estado])
  const tiendas = useApi(() => vendedores.listar({ limit: 200 }), [])
  const tienda = (id) => tiendas.datos?.find((v) => v.id_vendedor === id)?.nombre_tienda ?? `Vendedor #${id}`

  return (
    <>
      <Encabezado titulo="Supervisión de pedidos">
        <FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={(e) => e.replaceAll('_', ' ')} />
      </Encabezado>
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(p) => p.id_pedido}
              columnas={[
                { titulo: 'ID', celda: (p) => p.id_pedido },
                { titulo: 'Comprador', celda: (p) => p.cliente },
                { titulo: 'Vendedor', celda: (p) => tienda(p.id_vendedor) },
                { titulo: 'Fecha', celda: (p) => fecha(p.fecha) },
                { titulo: 'Total', celda: (p) => dinero(p.total) },
                { titulo: 'Estado', celda: (p) => <Chip estado={p.estado} /> },
                { titulo: 'Alerta', celda: (p) => p.incumplimiento_envio && <Chip tipo="bad">Incump.</Chip> },
                { titulo: 'Detalle', celda: (p) => <Boton onClick={() => setVer(p.id_pedido)}>Ver</Boton> },
              ]}
            />
          )}
        </Carga>
      </Panel>
      <Modal abierto={!!ver} alCerrar={() => setVer(null)} titulo="Revisión de pedido">
        {ver && <DetallePedido idPedido={ver} />}
        <div className="ac">
          <Boton variante="gy" onClick={() => setVer(null)}>Cerrar</Boton>
        </div>
      </Modal>
    </>
  )
}
