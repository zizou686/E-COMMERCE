import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { productos, usuarios, vendedores } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Carga, Encabezado } from '../../components/ui'
import { fechaHora } from '../../utils/formato'

export default function Panel() {
  const { usuario } = useAuth()
  const idV = usuario.vendedor?.id_vendedor
  const navigate = useNavigate()
  const datos = useApi(async () => {
    const [est, bajos] = await Promise.all([
      vendedores.estadisticas(idV),
      productos.listar({ id_vendedor: idV, stock_bajo: true, limit: 200 }),
    ])
    return { est, bajos: bajos.length }
  }, [idV])
  const avisos = useApi(() => usuarios.notificaciones({ limit: 6 }), [])

  const modulos = [
    ['Productos', 'Agregar y administrar', '/vendedor/productos'],
    ['Inventario', 'Existencias y stock', '/vendedor/inventario'],
    ['Pedidos', 'Preparar y enviar', '/vendedor/pedidos'],
    ['Ventas y estadísticas', 'Resultados de tu tienda', '/vendedor/ventas'],
    ['Configuración', 'Dirección de origen de envíos', '/vendedor/configuracion'],
  ]

  return (
    <>
      <Encabezado titulo="Panel principal" subtitulo="Aquí tienes un resumen de la actividad de tu tienda." />
      <Carga estado={datos}>
        {({ est, bajos }) => {
          const pe = est.pedidos_por_estado ?? {}
          const K = [
            ['Pedidos pendientes', pe.PENDIENTE_ENTREGA ?? 0, 'Por revisar y procesar', '/vendedor/pedidos'],
            ['Pedidos en preparación', (pe.EN_PREPARACION ?? 0) + (pe.LISTO_PARA_ENVIO ?? 0), 'En proceso de preparación', '/vendedor/pedidos'],
            ['Pedidos enviados', pe.ENVIADO ?? 0, 'En camino con paquetería', '/vendedor/pedidos'],
            ['Pedidos entregados', pe.ENTREGADO ?? 0, 'Entregados a clientes', '/vendedor/pedidos'],
            ['Alertas de inventario', bajos, 'Productos con stock bajo', '/vendedor/inventario', 1],
          ]
          return (
            <div className="k5">
              {K.map(([l, v, s, ruta, rojo]) => (
                <button key={l} className="c" onClick={() => navigate(ruta)}>
                  {l}
                  <b className={rojo && v ? 'rt' : undefined}>{v}</b>
                  <span>{s}</span>
                </button>
              ))}
            </div>
          )
        }}
      </Carga>
      <div className="dg">
        <div className="pn" style={{ flex: 2, minWidth: 300, minHeight: 0 }}>
          <h3 style={{ marginTop: 0 }}>Módulos de tu tienda</h3>
          <div className="k">
            {modulos.map(([l, s, ruta]) => (
              <button key={l} className="c" onClick={() => navigate(ruta)}>{l}<span>{s}</span></button>
            ))}
          </div>
        </div>
        <div className="al" style={{ flex: 1 }}>
          <b>Notificaciones importantes</b>
          <Carga estado={avisos}>
            {(lista) =>
              lista.length ? (
                lista.map((n) => (
                  <div key={n.id_notificacion} className="nt">
                    <b>{n.tipo.replaceAll('_', ' ').toLowerCase()}</b>
                    {n.mensaje}
                    <small>{fechaHora(n.fecha_creacion)}</small>
                  </div>
                ))
              ) : (
                <p className="em" style={{ padding: 0 }}>Sin notificaciones.</p>
              )
            }
          </Carga>
        </div>
      </div>
    </>
  )
}
