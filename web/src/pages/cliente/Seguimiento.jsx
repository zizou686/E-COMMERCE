import { useNavigate, useParams } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip } from '../../components/ui'
import { Historial, InfoPedido } from '../../components/Pedido'
import { fecha } from '../../utils/formato'

export default function Seguimiento() {
  const { idPedido } = useParams()
  const navigate = useNavigate()
  const datos = useApi(async () => {
    const [p, h] = await Promise.all([pedidos.obtener(idPedido), pedidos.historial(idPedido)])
    return { p, h }
  }, [idPedido])

  return (
    <>
      <div style={{ marginBottom: 12 }}><Boton onClick={() => navigate('/tienda/pedidos')}>Volver a mis pedidos</Boton></div>
      <Carga estado={datos}>
        {({ p, h }) => (
          <div className="pn" style={{ minHeight: 0 }}>
            <h1>Seguimiento · Pedido #{p.id_pedido} <Chip estado={p.estado} /></h1>
            {p.envio ? (
              <div className="bn bi" style={{ display: 'flex', gap: 28, flexWrap: 'wrap', margin: '16px 0' }}>
                <span><small className="mu">Fecha real de envío</small><b>{fecha(p.envio.fecha_envio)}</b></span>
                <span><small className="mu">Origen y destino (C.P.)</small><b>C.P. {p.envio.codigo_postal_origen} → C.P. {p.envio.codigo_postal_destino}</b></span>
                <span><small className="mu">Fecha estimada de entrega</small><b className="gt">{p.envio.fecha_estimada_entrega ?? '—'}</b></span>
                <span><small className="mu">Guía</small><b>{p.envio.id_envio_externo ?? '—'}</b></span>
              </div>
            ) : (
              <p className="sub" style={{ margin: '12px 0' }}>El vendedor aún no ha enviado este pedido.</p>
            )}
            <h3>Historial del pedido</h3>
            <Historial historial={h} />
            <h3>Detalle</h3>
            <InfoPedido pedido={p} />
            <div className="bx" style={{ textAlign: 'center', marginTop: 16 }}>El cambio final a ENTREGADO lo realiza automáticamente la paquetería.</div>
          </div>
        )}
      </Carga>
    </>
  )
}
