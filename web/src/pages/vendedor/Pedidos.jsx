import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, Panel, Tabla } from '../../components/ui'
import { FiltroEstado } from '../admin/Pedidos'
import { dinero, fecha, textoEstado } from '../../utils/formato'

export default function Pedidos() {
  const navigate = useNavigate()
  const [estado, setEstado] = useState('')
  const lista = useApi(() => pedidos.listar({ estado, limit: 200 }), [estado])
  const ir = (p) => navigate(`/vendedor/pedidos/${encodeURIComponent(p.id_pedido)}`)

  return (
    <>
      <Encabezado titulo="Pedidos">
        <Boton disabled={lista.cargando} onClick={lista.recargar}>Actualizar pedidos</Boton>
        <FiltroEstado valor={estado} alCambiar={setEstado} texto={textoEstado}
                      estados={['PENDIENTE_ENTREGA', 'EN_PREPARACION', 'LISTO_PARA_ENVIO', 'ENVIADO', 'ENTREGADO', 'CANCELADO']} />
      </Encabezado>
      <Panel>
        <Carga estado={lista}>
          {(filas) => (
            <Tabla
              filas={filas}
              clave={(p) => p.id_pedido}
              alClic={ir}
              columnas={[
                { titulo: 'Pedido', celda: (p) => '#' + p.id_pedido },
                { titulo: 'Comprador', celda: (p) => p.cliente },
                { titulo: 'Fecha', celda: (p) => fecha(p.fecha) },
                { titulo: 'Total', celda: (p) => dinero(p.total) },
                { titulo: 'Estado', celda: (p) => <><Chip estado={p.estado} /> {p.incumplimiento_envio && <Chip tipo="bad">Vencido</Chip>}</> },
                { titulo: 'Detalle', celda: (p) => <Boton aria-label={`Ver pedido ${p.id_pedido}`}>Ver</Boton> },
              ]}
            />
          )}
        </Carga>
      </Panel>
    </>
  )
}
