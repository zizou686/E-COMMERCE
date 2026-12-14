import { useAuth } from '../../auth/AuthContext'
import { vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Carga, Encabezado } from '../../components/ui'
import { dinero, textoEstado } from '../../utils/formato'

export default function Ventas() {
  const { usuario } = useAuth()
  const idV = usuario.vendedor?.id_vendedor
  const est = useApi(() => vendedores.estadisticas(idV), [idV])

  return (
    <>
      <Encabezado titulo="Ventas y estadísticas" subtitulo="Consulta el rendimiento de tu tienda."><button className="b t" type="button" disabled={est.cargando} onClick={est.recargar}>Actualizar estadísticas</button></Encabezado>
      <Carga estado={est}>
        {(e) => {
          const entregados = e.pedidos_por_estado?.ENTREGADO ?? 0
          const K = [
            ['Ventas totales', dinero(e.ventas_realizadas), 'Pedidos no cancelados'],
            ['Ingresos entregados', dinero(e.ingresos_entregados), 'Pedidos ya entregados'],
            ['Pedidos', e.numero_pedidos, `${entregados} entregados`],
            ['Ticket promedio', dinero(e.numero_pedidos ? e.ventas_realizadas / e.numero_pedidos : 0), 'Ventas / pedidos'],
            ['Incumplimientos de envío', e.incumplimientos_envio, 'Pedidos fuera de plazo'],
          ]
          const estados = Object.entries(e.pedidos_por_estado ?? {})
          const max = Math.max(1, ...estados.map(([, n]) => n))
          return (
            <>
              <div className="k5">
                {K.map(([l, v, s]) => (
                  <div key={l} className="c">{l}<b>{v}</b><span>{s}</span></div>
                ))}
              </div>
              <div className="dg">
                <div className="pn" style={{ flex: 2, minWidth: 300, minHeight: 0 }}>
                  <b>Pedidos por estado</b>
                  {estados.length ? (
                    <div role="list" style={{ marginTop: 12 }}>
                      {estados.map(([k, n]) => (
                        <div key={k} role="listitem" style={{ display: 'grid', gridTemplateColumns: '160px 1fr 40px', gap: 12, alignItems: 'center', margin: '10px 0' }}>
                          <span>{textoEstado(k)}</span>
                          <div className="br" style={{ width: '100%', height: 10, marginTop: 0 }}><i style={{ width: `${(n / max) * 100}%` }} /></div>
                          <b style={{ textAlign: 'right' }}>{n}</b>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="em">Aún no hay pedidos.</p>
                  )}
                </div>
                <div className="al" style={{ flex: 1 }}>
                  <b>Productos más vendidos</b>
                  {e.productos_mas_vendidos?.length ? (
                    e.productos_mas_vendidos.map((x) => (
                      <div key={x.producto} className="nt" style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                        <b>{x.producto}</b>
                        <span>{x.unidades} vendidos</span>
                      </div>
                    ))
                  ) : (
                    <p className="em" style={{ padding: 0 }}>Sin ventas todavía.</p>
                  )}
                </div>
              </div>
            </>
          )
        }}
      </Carga>
    </>
  )
}
