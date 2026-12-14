import { useNavigate, useParams } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga } from '../../components/ui'
import { Historial, InfoPedido } from '../../components/Pedido'
import AyudaCliente from '../../components/AyudaCliente'
import ReportePedido from '../../components/ReportePedido'
import { tituloPedido } from '../../utils/resumenPedido'
import { fecha } from '../../utils/formato'
export default function Seguimiento() {
  const { idPedido } = useParams()
  const navigate = useNavigate()
  const datos = useApi(async () => { const [p, h] = await Promise.all([pedidos.obtener(idPedido), pedidos.historial(idPedido)]); return { p, h } }, [idPedido])
  return <><div className="cliente-acciones" style={{ marginBottom: 12 }}><Boton onClick={() => navigate('/tienda/pedidos')}>← Volver a mis pedidos</Boton><Boton onClick={datos.recargar} disabled={datos.cargando}>{datos.cargando ? 'Actualizando…' : 'Actualizar detalles'}</Boton></div>
    <Carga estado={datos}>{({ p, h }) => <div className="pn detalle-compra" style={{ minHeight: 0 }}>
      <header className="detalle-compra-titulo"><h1>{tituloPedido(p)}</h1><p className="sub">{p.tienda && `${p.tienda} · `}Referencia #{p.id_pedido}</p>{p.estado !== 'ENTREGADO' && <p className="detalle-compra-estado">{p.estado === 'CANCELADO' ? 'Pedido cancelado' : p.estado === 'ENVIADO' ? 'En camino' : p.estado === 'LISTO_PARA_ENVIO' ? 'Listo para envío' : p.estado === 'EN_PREPARACION' ? 'En preparación' : 'Compra confirmada'}</p>}</header>
      <AyudaCliente titulo="Detalles de tu compra">{p.estado === 'ENTREGADO' ? 'Tu pedido ya llegó. Puedes consultar los detalles de la compra o reportar un problema.' : p.estado === 'CANCELADO' ? 'Este pedido fue cancelado. Consulta los movimientos o reporta un problema.' : 'Aquí puedes consultar los artículos de tu compra, cuándo llegará y pedir ayuda si la necesitas.'}</AyudaCliente>
      {p.estado === 'ENTREGADO' && <div className="bn entrega-texto" role="status" style={{ background: 'var(--ob)', color: 'var(--ot)', borderColor: 'var(--ot)' }}>¡Tu pedido llegó!{p.envio?.fecha_entrega_real ? ` Fecha de entrega: ${fecha(p.envio.fecha_entrega_real)}.` : ''}</div>}
      {p.envio ? <div className="bn bi detalle-compra-envio" style={{ display: 'flex', gap: 28, flexWrap: 'wrap', margin: '16px 0' }}><span><small className="mu">Fecha de envío</small><b>{fecha(p.envio.fecha_envio)}</b></span><span><small className="mu">Origen y destino (código postal)</small><b>{p.envio.codigo_postal_origen} → {p.envio.codigo_postal_destino}</b></span><span><small className="mu">{p.estado === 'ENTREGADO' ? 'Entrega real' : 'Entrega estimada'}</small><b className="gt">{p.estado === 'ENTREGADO' ? (p.envio.fecha_entrega_real ? fecha(p.envio.fecha_entrega_real) : 'Confirmada') : p.envio.fecha_estimada_entrega ?? '—'}</b></span><span><small className="mu">Número de seguimiento</small><b>{p.envio.id_envio_externo ?? '—'}</b></span></div> : !['ENTREGADO','CANCELADO'].includes(p.estado) && <p>El vendedor aún no ha enviado este pedido.</p>}
      <h3>Movimientos de tu pedido</h3><Historial historial={h} /><h3>Productos y detalles</h3><InfoPedido pedido={p} vistaComprador />{!['ENTREGADO','CANCELADO'].includes(p.estado) && <div className="bx" style={{ marginTop: 16 }}>Cuando la paquetería confirme la entrega, verás el nuevo estado aquí.</div>}<ReportePedido key={p.id_pedido} pedido={p}/>
    </div>}</Carga>
  </>
}
