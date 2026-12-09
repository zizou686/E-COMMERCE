import { useNavigate } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip } from '../../components/ui'
import { dinero, fecha } from '../../utils/formato'

export default function MisPedidos() {
  const navigate = useNavigate()
  const lista = useApi(() => pedidos.listar({ limit: 100 }), [])
  return (
    <div className="pn" style={{ minHeight: 0 }}>
      <h1 style={{ marginBottom: 16 }}>Mis pedidos realizados</h1>
      <Carga estado={lista}>
        {(filas) =>
          filas.length ? (
            filas.map((p) => (
              <div key={p.id_pedido} className="oc">
                <div>
                  <b>Pedido #{p.id_pedido}</b> <small className="mu" style={{ display: 'inline' }}>Fecha: {fecha(p.fecha)}</small>
                  <p className="sub" style={{ margin: '8px 0 0' }}>Compra #{p.id_compra} · Total {dinero(p.total)}</p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <Chip estado={p.estado} />
                  <div style={{ marginTop: 12 }}>
                    <Boton variante={p.estado === 'ENVIADO' ? 'g' : 't'} onClick={() => navigate(`/tienda/pedidos/${encodeURIComponent(p.id_pedido)}`)}>
                      {p.estado === 'ENVIADO' ? 'Rastrear envío →' : 'Ver detalle'}
                    </Boton>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className="em">Aún no tienes pedidos.</p>
          )
        }
      </Carga>
    </div>
  )
}
