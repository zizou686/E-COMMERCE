import { useNavigate } from 'react-router-dom'
import { pedidos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Chip, Encabezado } from '../../components/ui'
import AyudaCliente from '../../components/AyudaCliente'
import { dinero, fecha } from '../../utils/formato'
import { tituloPedido } from '../../utils/resumenPedido'

export default function MisPedidos() {
  const navigate = useNavigate()
  const lista = useApi(() => pedidos.listar({ limit: 100 }), [])
  return <div className="pn" style={{ minHeight: 0 }}>
    <Encabezado titulo="Mis pedidos"><Boton onClick={lista.recargar} disabled={lista.cargando}>{lista.cargando ? 'Actualizando…' : 'Actualizar pedidos'}</Boton></Encabezado>
    <AyudaCliente titulo="Consulta tus compras">Elige una compra y pulsa Ver detalle para consultar los productos, la entrega o pedir ayuda.</AyudaCliente>
    <Carga estado={lista}>{filas => filas.length ? filas.map(p => <article key={p.id_pedido} className="oc compra-resumen">
      <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
        <h2 style={{ fontSize: '1.15em', margin: '0 0 6px' }}>{tituloPedido(p)}</h2>
        {p.tienda && <p className="sub" style={{margin:'0 0 6px'}}>{p.tienda}</p>}
        <p className="sub" style={{margin:0}}>Comprado el {fecha(p.fecha)} · <b>{dinero(p.total)}</b></p>
        <small className="mu">Referencia #{p.id_pedido}</small>
        {p.estado_reporte && <p className="marca-reporte"><span aria-hidden="true">▣</span> {p.estado_reporte === 'ABIERTA' ? 'Reporte enviado · En revisión' : 'Reporte atendido'}</p>}
      </div>
      <div style={{textAlign:'right',flexShrink:0}}><Chip estado={p.estado}/><div style={{marginTop:12}}><Boton variante="t" aria-label={`Ver detalle de ${tituloPedido(p)}, referencia ${p.id_pedido}`} onClick={()=>navigate(`/tienda/pedidos/${encodeURIComponent(p.id_pedido)}`)}>Ver detalle</Boton></div></div>
    </article>) : <div><p className="em">Todavía no has hecho pedidos.</p><Boton variante="g" onClick={()=>navigate('/tienda')}>Explorar productos</Boton></div>}</Carga>
  </div>
}
