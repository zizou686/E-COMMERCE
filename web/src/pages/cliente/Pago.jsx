import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { compras, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Check, Chip, Encabezado, useAccion } from '../../components/ui'
import { useConfirmacionCliente } from '../../components/ConfirmacionCliente'
import AyudaCliente from '../../components/AyudaCliente'
import { useCarrito } from '../../layouts/ClienteLayout'
import { FormDireccion, textoDireccion } from './Direcciones'
import { dinero, fechaHora } from '../../utils/formato'
const METODOS = [['TARJETA_CREDITO', 'Tarjeta de crédito'], ['TARJETA_DEBITO', 'Tarjeta de débito'], ['TRANSFERENCIA', 'Transferencia'], ['PAYPAL', 'PayPal']]
export default function Pago() {
  const navigate = useNavigate()
  const { carrito, recargarCarrito } = useCarrito()
  const dirs = useApi(() => usuarios.direcciones(), [])
  const [idDir, setIdDir] = useState(null)
  const [metodo, setMetodo] = useState('TARJETA_CREDITO')
  const [nueva, setNueva] = useState(false)
  const [resultado, setResultado] = useState(null)
  const accion = useAccion()
  const confirmar = useConfirmacionCliente()
  const direccion = dirs.datos?.find((d) => d.id_direccion === idDir)
  const problemas = carrito.advertencias?.length > 0 || carrito.items.some((i) => !i.disponible)
  useEffect(() => {
    if (!dirs.cargando && dirs.datos?.length && !dirs.datos.some((d) => d.id_direccion === idDir)) setIdDir((dirs.datos.find((d) => d.es_principal) ?? dirs.datos[0]).id_direccion)
  }, [dirs.datos, dirs.cargando, idDir])
  const pagar = async () => {
    if (!direccion || nueva || problemas || accion.ocupado || dirs.cargando || dirs.error || !carrito.items.length) return
    const aceptado = await confirmar({ titulo: '¿Confirmas tu compra?', aceptar: 'Sí, confirmar compra', detalle: <><p>¿Todo está correcto? Revisa tu compra. No se realizará ningún cobro real.</p><div className="resumen-confirmacion"><p><b>Entrega:</b> {textoDireccion(direccion)}</p><p><b>Método:</b> {METODOS.find(([v]) => v === metodo)?.[1]}</p>{carrito.items.map((i) => <p key={i.id_producto}>{i.nombre} × {i.cantidad}: {dinero(i.subtotal)}</p>)}<p><b>Total: {dinero(carrito.total)} MXN</b></p></div></> })
    if (!aceptado) return
    const r = await accion.ejecutar(async () => {
      const compra = await compras.crear(idDir)
      return compras.pagar(compra.id_compra, metodo)
    }, 'Pago confirmado')
    if (r) setResultado(r)
    recargarCarrito()
  }
  if (resultado) {
    const { compra, pedidos } = resultado
    const filas = [['Número de compra', `#${compra.id_compra}`], ['Fecha y hora', fechaHora(compra.fecha_compra)], ['Pedidos generados', pedidos.map((p) => `#${p.id_pedido}`).join(', ')], ['Estado inicial', <Chip key="e" estado="PENDIENTE_ENTREGA" />], ['Dirección de entrega', `${compra.calle_entrega}, ${compra.municipio_entrega}`], ['Total simulado', <b key="t" className="gt">{dinero(compra.total)} MXN</b>]]
    return <div className="cd"><div className="pn" style={{ minHeight: 0, textAlign: 'center' }}>
      <span className="av" style={{ width: 64, height: 64, background: 'var(--ob)', color: 'var(--ot)' }}><Check width="32" height="32" /></span>
      <h1 style={{ margin: '12px 0 4px' }}>¡Tu compra está confirmada!</h1><p role="status">El vendedor puede comenzar a preparar tu pedido. No se realizó un cargo real.</p>
      <div className="bx" style={{ textAlign: 'left' }}>{filas.map(([a, b]) => <div key={a} className="cl" style={{ justifyContent: 'space-between' }}><span>{a}</span><span>{b}</span></div>)}</div>
      <div className="ac" style={{ justifyContent: 'center' }}><Boton variante="g" onClick={() => navigate('/tienda/pedidos')}>Ver mis pedidos</Boton><Boton onClick={() => navigate('/tienda')}>Volver al catálogo</Boton></div>
    </div></div>
  }
  if (!carrito.items.length) return <div className="pn" style={{ minHeight: 0 }}><h1>Confirmar pago</h1><p className="em">Tu carrito está vacío.</p>{accion.error && <p role="alert" className="fe">{accion.error}</p>}<Boton variante="g" onClick={() => navigate('/tienda')}>Ir al catálogo</Boton></div>
  const unidades = carrito.items.reduce((a, x) => a + x.cantidad, 0)
  return <div className="cliente-pago">
    <Encabezado titulo="Confirmar envío y pago"><Boton disabled={accion.ocupado} onClick={() => navigate('/tienda/carrito')}>← Volver al carrito</Boton></Encabezado>
    <AyudaCliente siempre titulo="Tres pasos para terminar">Elige dónde recibir tu pedido, selecciona un método de pago de prueba y revisa el total. Podrás cancelar antes de confirmar.</AyudaCliente>
    <div className="pn" style={{ minHeight: 0 }}><div className="dg" style={{ alignItems: 'stretch' }}>
      <div style={{ flex: 1.3, minWidth: 280 }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>1. ¿Dónde quieres recibir tu pedido?</h2>
        <Carga estado={dirs}>{(lista) => <fieldset className="fs" disabled={accion.ocupado}><legend className="sr">Dirección de entrega</legend>{lista.map((d) => <label key={d.id_direccion} className="chp" style={{ display: 'flex', width: '100%', boxSizing: 'border-box', marginBottom: 8, borderColor: idDir === d.id_direccion ? 'var(--pri)' : undefined }}><input type="radio" name="dir" checked={idDir === d.id_direccion} onChange={() => setIdDir(d.id_direccion)} /><span><b>{d.nombre_direccion || 'Dirección'}</b> · {textoDireccion(d)}</span></label>)}{!lista.length && !nueva && <p className="em">Todavía no tienes una dirección. Agrega una para continuar.</p>}</fieldset>}</Carga>
        {nueva ? <FormDireccion confirmarGuardado alGuardar={(d) => { setNueva(false); setIdDir(d.id_direccion); dirs.recargar() }} alCancelar={() => setNueva(false)} /> : <Boton disabled={accion.ocupado} onClick={() => setNueva(true)}>+ Agregar dirección</Boton>}
        <h2 style={{ margin: '16px 0 12px', fontSize: 18 }}>2. Elige un método de pago de prueba</h2><fieldset className="fs" disabled={accion.ocupado}><legend className="sr">Método de pago</legend>{METODOS.map(([v, t]) => <label key={v} style={{ display: 'block', marginBottom: 6 }}><input type="radio" name="pm" checked={metodo === v} onChange={() => setMetodo(v)} /> {t}</label>)}</fieldset><small className="mu">Es un pago simulado. No necesitas introducir datos bancarios.</small>
      </div>
      <div className="pn" style={{ flex: 1, minWidth: 260, minHeight: 0, background: 'var(--bg)' }}>
        <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>3. Revisa tu pedido</h2>{carrito.items.map((i) => <div key={i.id_producto} className="cl" style={{ justifyContent: 'space-between' }}><span>{i.nombre} × {i.cantidad}</span><b>{dinero(i.subtotal)}</b></div>)}
        <div className="cl" style={{ justifyContent: 'space-between' }}><span>Productos ({unidades}):</span><b>{dinero(carrito.total)}</b></div><div className="cl" style={{ justifyContent: 'space-between' }}><span>Envío:</span><b className="gt">Gratis</b></div><p style={{ fontSize: 18, display: 'flex', justifyContent: 'space-between' }}><b>Total:</b><b style={{ color: 'var(--pt)' }}>{dinero(carrito.total)}</b></p>
        <p>Si compras en varias tiendas, recibirás un pedido de cada una. Podrás consultar todos en Mis pedidos.</p>
        {(!direccion || nueva) && <p className="fe">Elige o termina de guardar una dirección para continuar.</p>}{problemas && <p className="fe">Vuelve al carrito y revisa los productos disponibles.</p>}<p className="fe" role="alert">{accion.error}</p>
        <Boton variante="g" className="w" disabled={accion.ocupado || !direccion || nueva || problemas || dirs.cargando || !!dirs.error} onClick={pagar}>{accion.ocupado ? 'Procesando…' : `Revisar y confirmar ${dinero(carrito.total)}`}</Boton>
      </div>
    </div></div>
  </div>
}
