import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { compras, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Check, Chip, Encabezado, useAccion } from '../../components/ui'
import AyudaCliente from '../../components/AyudaCliente'
import { useCarrito } from '../../layouts/ClienteLayout'
import { FormDireccion, textoDireccion } from './Direcciones'
import { dinero, fechaHora } from '../../utils/formato'

const METODOS = [['TARJETA_CREDITO', 'Tarjeta de crédito'], ['TARJETA_DEBITO', 'Tarjeta de débito'], ['TRANSFERENCIA', 'Transferencia'], ['PAYPAL', 'PayPal']]
const PASOS = ['Envío', 'Pago', 'Confirmar']
const AYUDA = [
  'Elige la dirección donde quieres recibir tu pedido o agrega una nueva.',
  'Selecciona un método de pago de prueba. No necesitas datos bancarios: el pago es simulado.',
  'Revisa que todo esté correcto. Puedes regresar a cualquier paso antes de confirmar.',
]

/** Indicador de avance: marca los pasos terminados y el actual (aria-current="step"). */
function IndicadorPasos({ paso, irA }) {
  return <ol className="pasos-compra" aria-label="Pasos para terminar tu compra">
    {PASOS.map((nombre, i) => {
      const n = i + 1
      const estado = n < paso ? 'hecho' : n === paso ? 'actual' : 'pendiente'
      const contenido = <><span className="pasos-num" aria-hidden="true">{n < paso ? <Check width="16" height="16" /> : n}</span><span>{nombre}</span></>
      return <li key={nombre} data-estado={estado} aria-current={n === paso ? 'step' : undefined}>
        {n < paso
          ? <button type="button" className="pasos-boton" onClick={() => irA(n)} aria-label={`Paso ${n}, ${nombre}: terminado. Volver a este paso`}>{contenido}</button>
          : <span className="pasos-boton" aria-label={`Paso ${n}, ${nombre}${n === paso ? ': paso actual' : ''}`}>{contenido}</span>}
      </li>
    })}
  </ol>
}

/** Resumen compacto que acompaña los pasos 1 y 2. */
function ResumenLateral({ carrito, unidades }) {
  return <aside className="pn pago-resumen" aria-label="Resumen de tu compra">
    <h2>Tu compra</h2>
    <div className="cl pago-fila"><span>Productos ({unidades})</span><b className="pago-monto">{dinero(carrito.total)}</b></div>
    <div className="cl pago-fila"><span>Envío</span><b className="gt">Gratis</b></div>
    <p className="pago-total"><b>Total</b><b className="pago-monto">{dinero(carrito.total)}</b></p>
  </aside>
}

export default function Pago() {
  const navigate = useNavigate()
  const { carrito, recargarCarrito } = useCarrito()
  const dirs = useApi(() => usuarios.direcciones(), [])
  const [paso, setPaso] = useState(1)
  const [idDir, setIdDir] = useState(null)
  const [metodo, setMetodo] = useState('TARJETA_CREDITO')
  const [nueva, setNueva] = useState(false)
  const [resultado, setResultado] = useState(null)
  const accion = useAccion()
  const tituloPaso = useRef(null)
  const primerRender = useRef(true)
  const direccion = dirs.datos?.find((d) => d.id_direccion === idDir)
  const problemas = carrito.advertencias?.length > 0 || carrito.items.some((i) => !i.disponible)
  const nombreMetodo = METODOS.find(([v]) => v === metodo)?.[1]

  useEffect(() => {
    if (!dirs.cargando && dirs.datos?.length && !dirs.datos.some((d) => d.id_direccion === idDir)) setIdDir((dirs.datos.find((d) => d.es_principal) ?? dirs.datos[0]).id_direccion)
  }, [dirs.datos, dirs.cargando, idDir])

  // Al cambiar de paso: subir al inicio y llevar el foco al título del paso (lectores de pantalla y teclado).
  useEffect(() => {
    if (primerRender.current) { primerRender.current = false; return }
    window.scrollTo({ top: 0 })
    tituloPaso.current?.focus()
  }, [paso])

  const irA = (n) => { if (!accion.ocupado) setPaso(n) }
  const puedeEnvio = !!direccion && !nueva && !dirs.cargando && !dirs.error

  const pagar = async () => {
    if (!puedeEnvio || problemas || accion.ocupado || !carrito.items.length) return
    const r = await accion.ejecutar(async () => {
      const compra = await compras.crear(idDir)
      return compras.pagar(compra.id_compra, metodo)
    }, 'Pago confirmado')
    if (r) setResultado(r)
    recargarCarrito()
  }

  if (resultado) {
    const { compra, pedidos } = resultado
    const filas = [['Número de compra', `#${compra.id_compra}`], ['Fecha y hora', fechaHora(compra.fecha_compra)], ['Pedidos generados', pedidos.map((p) => `#${p.id_pedido}`).join(', ')], ['Estado inicial', <Chip key="e" estado="PENDIENTE_ENTREGA" />], ['Dirección de entrega', `${compra.calle_entrega}, ${compra.municipio_entrega}`], ['Total simulado', <b key="t" className="gt pago-monto">{dinero(compra.total)} MXN</b>]]
    return <div className="cd"><div className="pn" style={{ minHeight: 0, textAlign: 'center' }}>
      <span className="av" style={{ width: 64, height: 64, background: 'var(--ob)', color: 'var(--ot)' }}><Check width="32" height="32" /></span>
      <h1 style={{ margin: '12px 0 4px' }}>¡Tu compra está confirmada!</h1><p role="status">El vendedor puede comenzar a preparar tu pedido. No se realizó un cargo real.</p>
      <div className="bx" style={{ textAlign: 'left' }}>{filas.map(([a, b]) => <div key={a} className="cl" style={{ justifyContent: 'space-between' }}><span>{a}</span><span>{b}</span></div>)}</div>
      <div className="ac" style={{ justifyContent: 'center' }}><Boton variante="g" onClick={() => navigate('/tienda/pedidos')}>Ver mis pedidos</Boton><Boton onClick={() => navigate('/tienda')}>Volver al catálogo</Boton></div>
    </div></div>
  }

  if (!carrito.items.length) return <div className="pn" style={{ minHeight: 0 }}><h1>Confirmar pago</h1><p className="em">Tu carrito está vacío.</p>{accion.error && <p role="alert" className="fe">{accion.error}</p>}<Boton variante="g" onClick={() => navigate('/tienda')}>Ir al catálogo</Boton></div>

  const unidades = carrito.items.reduce((a, x) => a + x.cantidad, 0)
  const titulo = (texto) => <h2 ref={tituloPaso} tabIndex={-1} className="pago-titulo-paso">Paso {paso} de 3 · {texto}</h2>

  return <div className="cliente-pago">
    <Encabezado titulo="Finalizar compra" />
    <IndicadorPasos paso={paso} irA={irA} />
    <AyudaCliente siempre titulo={`Paso ${paso}: ${PASOS[paso - 1]}`}>{AYUDA[paso - 1]}</AyudaCliente>

    {paso === 1 && <div className="pago-paso">
      <section className="pn pago-principal">
        {titulo('¿Dónde quieres recibir tu pedido?')}
        <Carga estado={dirs}>{(lista) => <fieldset className="fs" disabled={accion.ocupado}><legend className="sr">Dirección de entrega</legend>{lista.map((d) => <label key={d.id_direccion} className="chp pago-opcion" style={{ borderColor: idDir === d.id_direccion ? 'var(--pri)' : undefined }}><input type="radio" name="dir" checked={idDir === d.id_direccion} onChange={() => setIdDir(d.id_direccion)} /><span><b>{d.nombre_direccion || 'Dirección'}</b> · {textoDireccion(d)}</span></label>)}{!lista.length && !nueva && <p className="em">Todavía no tienes una dirección. Agrega una para continuar.</p>}</fieldset>}</Carga>
        {nueva ? <FormDireccion confirmarGuardado alGuardar={(d) => { setNueva(false); setIdDir(d.id_direccion); dirs.recargar() }} alCancelar={() => setNueva(false)} /> : <Boton onClick={() => setNueva(true)}>+ Agregar dirección</Boton>}
        {!puedeEnvio && !dirs.cargando && <p className="fe">Elige o termina de guardar una dirección para continuar.</p>}
        <div className="ac pago-navegacion">
          <Boton onClick={() => navigate('/tienda/carrito')}>← Volver al carrito</Boton>
          <Boton variante="g" disabled={!puedeEnvio} onClick={() => setPaso(2)}>Continuar al pago →</Boton>
        </div>
      </section>
      <ResumenLateral carrito={carrito} unidades={unidades} />
    </div>}

    {paso === 2 && <div className="pago-paso">
      <section className="pn pago-principal">
        {titulo('Elige un método de pago de prueba')}
        <fieldset className="fs"><legend className="sr">Método de pago</legend>{METODOS.map(([v, t]) => <label key={v} className="chp pago-opcion" style={{ borderColor: metodo === v ? 'var(--pri)' : undefined }}><input type="radio" name="pm" checked={metodo === v} onChange={() => setMetodo(v)} /><span>{t}</span></label>)}</fieldset>
        <small className="mu">Es un pago simulado. No necesitas introducir datos bancarios.</small>
        <div className="ac pago-navegacion">
          <Boton onClick={() => setPaso(1)}>← Regresar a envío</Boton>
          <Boton variante="g" onClick={() => setPaso(3)}>Revisar compra →</Boton>
        </div>
      </section>
      <ResumenLateral carrito={carrito} unidades={unidades} />
    </div>}

    {paso === 3 && <section className="pn pago-principal pago-revision">
      {titulo('Revisa y confirma tu compra')}
      <div className="pago-datos">
        <div className="bx"><div className="pago-dato-cabecera"><b>Entrega</b><Boton disabled={accion.ocupado} onClick={() => setPaso(1)} aria-label="Cambiar la dirección de entrega">Cambiar</Boton></div><p>{direccion ? textoDireccion(direccion) : '—'}</p></div>
        <div className="bx"><div className="pago-dato-cabecera"><b>Método de pago</b><Boton disabled={accion.ocupado} onClick={() => setPaso(2)} aria-label="Cambiar el método de pago">Cambiar</Boton></div><p>{nombreMetodo} <span className="mu">(simulado)</span></p></div>
      </div>
      <h3 className="pago-subtitulo">Productos</h3>
      {carrito.items.map((i) => <div key={i.id_producto} className="cl pago-fila"><span>{i.nombre} × {i.cantidad}</span><b className="pago-monto">{dinero(i.subtotal)}</b></div>)}
      <div className="cl pago-fila"><span>Envío</span><b className="gt">Gratis</b></div>
      <p className="pago-total"><b>Total a pagar</b><b className="pago-monto">{dinero(carrito.total)} MXN</b></p>
      <p className="mu">Si compras en varias tiendas, recibirás un pedido de cada una. No se realizará ningún cobro real.</p>
      {problemas && <p className="fe">Vuelve al carrito y revisa los productos disponibles.</p>}
      <p className="fe" role="alert">{accion.error}</p>
      <div className="ac pago-navegacion">
        <Boton disabled={accion.ocupado} onClick={() => setPaso(2)}>← Regresar a pago</Boton>
        <Boton variante="g" disabled={accion.ocupado || !puedeEnvio || problemas} onClick={pagar}>{accion.ocupado ? 'Procesando…' : `Confirmar y pagar ${dinero(carrito.total)}`}</Boton>
      </div>
    </section>}
  </div>
}
