import { useNavigate } from 'react-router-dom'
import { reportes, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Carga, Encabezado, useAccion } from '../../components/ui'
import { dinero, fechaHora } from '../../utils/formato'

export default function Inicio() {
  const navigate = useNavigate()
  const resumen = useApi(() => reportes.resumen(), [])
  const avisos = useApi(() => usuarios.notificaciones({ leida: false, limit: 8 }), [])
  const { ejecutar } = useAccion()

  const leer = async (n) => {
    if (await ejecutar(() => usuarios.marcarLeida(n.id_notificacion))) avisos.recargar()
  }

  return (
    <>
      <Encabezado titulo="Panel administrativo" />
      <div className="dg">
        <Carga estado={resumen}>
          {(r) => {
            const pe = r.pedidos_por_estado ?? {}
            const tarjetas = [
              ['Usuarios registrados', r.usuarios, '/admin/clientes'],
              ['Vendedores activos', r.vendedores_por_estado?.ACTIVO ?? 0, '/admin/vendedores'],
              ['Vendedores suspendidos', (r.vendedores_por_estado?.SUSPENDIDO ?? 0) + (r.vendedores_por_estado?.INACTIVO ?? 0), '/admin/vendedores', 1],
              ['Productos por revisar', r.productos_por_estado?.PENDIENTE_REVISION ?? 0, '/admin/productos', 1],
              ['Pedidos en proceso', (pe.PENDIENTE_ENTREGA ?? 0) + (pe.EN_PREPARACION ?? 0) + (pe.LISTO_PARA_ENVIO ?? 0) + (pe.ENVIADO ?? 0), '/admin/pedidos'],
              ['Pedidos entregados', pe.ENTREGADO ?? 0, '/admin/pedidos'],
              ['Incidencias abiertas', r.incidencias_abiertas, '/admin/incidencias', 1],
              ['Ingresos confirmados', dinero(r.ingresos_confirmados), null],
            ]
            return (
              <div className="k">
                {tarjetas.map(([l, v, ruta, rojo]) => {
                  const contenido = (
                    <>
                      {l}
                      <b className={rojo && v ? 'rt' : undefined}>{v}</b>
                    </>
                  )
                  return ruta ? (
                    <button key={l} className="c" onClick={() => navigate(ruta)}>{contenido}</button>
                  ) : (
                    <div key={l} className="c">{contenido}</div>
                  )
                })}
              </div>
            )
          }}
        </Carga>
        <div className="al">
          <b>Alertas relevantes</b>
          <Carga estado={avisos}>
            {(lista) =>
              lista.length ? (
                lista.map((n) => (
                  <div key={n.id_notificacion} className="nt">
                    <b>{n.tipo.replaceAll('_', ' ').toLowerCase()}</b>
                    {n.mensaje}
                    <small>
                      {fechaHora(n.fecha_creacion)} ·{' '}
                      <button className="ln" style={{ fontSize: 11 }} onClick={() => leer(n)}>Marcar como leída</button>
                    </small>
                  </div>
                ))
              ) : (
                <p className="em" style={{ padding: 0 }}>No hay alertas pendientes.</p>
              )
            }
          </Carga>
        </div>
      </div>
    </>
  )
}
