import { Link, useNavigate, useParams } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado, useAccion } from '../../components/ui'
import { Historial, InfoPedido } from '../../components/Pedido'
import { dinero, fecha } from '../../utils/formato'

/** Siguiente paso que puede dar el vendedor según el estado (ver TRANSICIONES en el API). */
const SIGUIENTE = {
  PENDIENTE_ENTREGA: ['Marcar como en preparación', (id) => pedidos.cambiarEstado(id, 'EN_PREPARACION'), 'Pedido en preparación'],
  EN_PREPARACION: ['Marcar como listo para envío', (id) => pedidos.cambiarEstado(id, 'LISTO_PARA_ENVIO'), 'Pedido listo para envío'],
  LISTO_PARA_ENVIO: ['Registrar envío con paquetería', (id) => pedidos.crearEnvio(id), 'Envío registrado: pedido enviado'],
}

export default function PedidoDetalle() {
  const { idPedido } = useParams()
  const navigate = useNavigate()
  const datos = useApi(async () => {
    const [p, h] = await Promise.all([pedidos.obtener(idPedido), pedidos.historial(idPedido)])
    return { p, h }
  }, [idPedido])
  const accion = useAccion()

  const avanzar = async (p) => {
    const [, fn, msg] = SIGUIENTE[p.estado]
    if (await accion.ejecutar(() => fn(p.id_pedido), msg)) datos.recargar()
  }

  return (
    <>
      <Encabezado titulo="Preparación del pedido" subtitulo="Revisa la información del pedido y avanza su estado.">
        <Boton onClick={() => navigate('/vendedor/pedidos')}>Volver a pedidos</Boton>
      </Encabezado>
      <Carga estado={datos}>
        {({ p, h }) => {
          const sig = SIGUIENTE[p.estado]
          return (
            <>
              <div className="pn" style={{ minHeight: 0, marginBottom: 16 }}>
                <b style={{ fontSize: 18 }}>Pedido #{p.id_pedido}</b> <Chip estado={p.estado} />
                <p className="sub" style={{ margin: '8px 0 0' }}>Realizado el {fecha(p.fecha)} · Total: {dinero(p.total)}</p>
              </div>
              <div className="dg">
                <div className="pn" style={{ flex: 1, minWidth: 280, minHeight: 0 }}>
                  <h3 style={{ marginTop: 0 }}>Información del pedido</h3>
                  <InfoPedido pedido={p} />
                </div>
                <div className="pn" style={{ flex: 1, minWidth: 280, minHeight: 0 }}>
                  <h3 style={{ marginTop: 0 }}>Historial</h3>
                  <Historial historial={h} />
                </div>
              </div>
              {sig && (
                <div className="pn" style={{ minHeight: 0, marginTop: 16 }}>
                  <h3 style={{ marginTop: 0 }}>Actualizar estado del pedido</h3>
                  {p.estado === 'LISTO_PARA_ENVIO' && (
                    <p className="sub" style={{ margin: '0 0 12px' }}>
                      Se registrará el envío en la paquetería. Necesitas una <Link className="lnk" to="/vendedor/configuracion">dirección de origen</Link>.
                    </p>
                  )}
                  <Boton variante="g" disabled={accion.ocupado} onClick={() => avanzar(p)}>{sig[0]}</Boton>
                  <p className="fe" role="alert">{accion.error}</p>
                </div>
              )}
            </>
          )
        }}
      </Carga>
    </>
  )
}
