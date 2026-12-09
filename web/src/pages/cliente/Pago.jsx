import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { compras, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Check, Chip, Encabezado, useAccion } from '../../components/ui'
import { useCarrito } from '../../layouts/ClienteLayout'
import { FormDireccion, textoDireccion } from './Direcciones'
import { dinero, fechaHora } from '../../utils/formato'

/**
 * Pago SIMULADO: el API solo recibe el método de pago (no hay pasarela real).
 * Por seguridad esta pantalla NO pide número de tarjeta ni CVV: datos de tarjeta jamás deben pasar
 * por nuestro servidor (estándar PCI-DSS). En un sistema real se usaría el formulario de la pasarela.
 */
const METODOS = [
  ['TARJETA_CREDITO', 'Tarjeta de crédito'],
  ['TARJETA_DEBITO', 'Tarjeta de débito'],
  ['TRANSFERENCIA', 'Transferencia'],
  ['PAYPAL', 'PayPal'],
]

export default function Pago() {
  const navigate = useNavigate()
  const { carrito, recargarCarrito } = useCarrito()
  const dirs = useApi(() => usuarios.direcciones(), [])
  const [idDir, setIdDir] = useState(null)
  const [metodo, setMetodo] = useState('TARJETA_CREDITO')
  const [nueva, setNueva] = useState(false)
  const [resultado, setResultado] = useState(null)
  const accion = useAccion()

  useEffect(() => {
    if (dirs.datos?.length && idDir == null) setIdDir((dirs.datos.find((d) => d.es_principal) ?? dirs.datos[0]).id_direccion)
  }, [dirs.datos, idDir])

  const pagar = async () => {
    if (!idDir) return accion.setError('Elige o agrega una dirección de entrega.')
    const r = await accion.ejecutar(async () => {
      const compra = await compras.crear(idDir)
      return compras.pagar(compra.id_compra, metodo)
    }, 'Pago confirmado')
    if (r) {
      setResultado(r)
      recargarCarrito()
    } else {
      recargarCarrito()
    }
  }

  if (resultado) {
    const { compra, pedidos } = resultado
    const filas = [
      ['Número de compra', `#${compra.id_compra}`],
      ['Fecha y hora', fechaHora(compra.fecha_compra)],
      ['Pedidos generados', pedidos.map((p) => `#${p.id_pedido}`).join(', ')],
      ['Estado inicial asignado', <Chip key="e" estado="PENDIENTE_ENTREGA" />],
      ['Dirección de entrega', `${compra.calle_entrega}, ${compra.municipio_entrega}`],
      ['Total pagado', <b key="t" className="gt">{dinero(compra.total)} MXN</b>],
    ]
    return (
      <div className="cd">
        <div className="pn" style={{ minHeight: 0, textAlign: 'center' }}>
          <span className="av" style={{ width: 64, height: 64, background: 'var(--ob)', color: 'var(--ot)' }}><Check width="32" height="32" /></span>
          <h1 style={{ margin: '12px 0 4px' }}>¡Pago confirmado y pedido creado!</h1>
          <p className="sub" style={{ margin: '0 0 20px' }}>Hemos notificado al vendedor para que comience la preparación de tu paquete.</p>
          <div className="bx" style={{ textAlign: 'left' }}>
            {filas.map(([a, b]) => (
              <div key={a} className="cl" style={{ justifyContent: 'space-between' }}><span>{a}</span><span>{b}</span></div>
            ))}
          </div>
          <div className="ac" style={{ justifyContent: 'center', marginTop: 20 }}>
            <Boton variante="g" onClick={() => navigate('/tienda/pedidos')}>Ver mis pedidos →</Boton>
            <Boton onClick={() => navigate('/tienda')}>Volver al catálogo</Boton>
          </div>
        </div>
      </div>
    )
  }

  if (!carrito.items.length)
    return (
      <div className="pn" style={{ minHeight: 0 }}>
        <h1>Confirmar pago</h1>
        <p className="em">Tu carrito está vacío.</p>
        <Boton variante="g" onClick={() => navigate('/tienda')}>Ir al catálogo</Boton>
      </div>
    )

  const unidades = carrito.items.reduce((a, x) => a + x.cantidad, 0)
  return (
    <>
      <Encabezado titulo="Confirmar envío y pago">
        <Boton onClick={() => navigate('/tienda/carrito')}>Volver al carrito</Boton>
      </Encabezado>
      <div className="pn" style={{ minHeight: 0 }}>
        <div className="dg" style={{ alignItems: 'stretch' }}>
          <div style={{ flex: 1.3, minWidth: 280 }}>
            <h2 style={{ margin: '0 0 12px', fontSize: 18 }}>1. Dirección de entrega</h2>
            <Carga estado={dirs}>
              {(lista) => (
                <fieldset className="fs">
                  <legend className="sr">Dirección de entrega</legend>
                  {lista.map((d) => (
                    <label key={d.id_direccion} className="chp" style={{ display: 'flex', width: '100%', boxSizing: 'border-box', marginBottom: 8, borderColor: idDir === d.id_direccion ? 'var(--pri)' : undefined }}>
                      <input type="radio" name="dir" checked={idDir === d.id_direccion} onChange={() => setIdDir(d.id_direccion)} />
                      <span><b>{d.nombre_direccion || 'Dirección'}</b> · {textoDireccion(d)}</span>
                    </label>
                  ))}
                  {!lista.length && !nueva && <p className="em" style={{ padding: 0 }}>Aún no tienes direcciones.</p>}
                </fieldset>
              )}
            </Carga>
            {nueva ? (
              <FormDireccion alGuardar={(d) => (setNueva(false), setIdDir(d.id_direccion), dirs.recargar())} alCancelar={() => setNueva(false)} />
            ) : (
              <Boton onClick={() => setNueva(true)}>+ Agregar dirección</Boton>
            )}
            <h2 style={{ margin: '16px 0 12px', fontSize: 18 }}>2. Método de pago</h2>
            <fieldset className="fs">
              <legend className="sr">Método de pago</legend>
              {METODOS.map(([v, t]) => (
                <label key={v} style={{ display: 'block', marginBottom: 6 }}>
                  <input type="radio" name="pm" checked={metodo === v} onChange={() => setMetodo(v)} /> {t}
                </label>
              ))}
            </fieldset>
            <small className="mu">Pago simulado para la demostración: no se solicitan ni guardan datos de tarjeta.</small>
          </div>
          <div className="pn" style={{ flex: 1, minWidth: 260, minHeight: 0, background: 'var(--bg)' }}>
            <h2 style={{ margin: '0 0 12px', fontSize: 16 }}>Resumen del pedido</h2>
            {carrito.items.map((i) => (
              <div key={i.id_producto} className="cl" style={{ justifyContent: 'space-between' }}><span>{i.nombre} × {i.cantidad}</span><b>{dinero(i.subtotal)}</b></div>
            ))}
            <div className="cl" style={{ justifyContent: 'space-between' }}><span>Productos ({unidades}):</span><b>{dinero(carrito.total)}</b></div>
            <div className="cl" style={{ justifyContent: 'space-between' }}><span>Envío:</span><b className="gt">Gratis</b></div>
            <p style={{ fontSize: 18, display: 'flex', justifyContent: 'space-between', margin: '12px 0' }}>
              <b>Total a pagar:</b><b style={{ color: 'var(--pt)' }}>{dinero(carrito.total)}</b>
            </p>
            <div className="bn">
              <b>Nota importante del sistema:</b>
              <br />Una vez confirmado el pago, se crea un pedido por cada tienda en estado PENDIENTE DE ENTREGA.
            </div>
            <p className="fe" role="alert">{accion.error}</p>
            <Boton variante="g" className="w" disabled={accion.ocupado} onClick={pagar}>
              {accion.ocupado ? 'Procesando…' : `Confirmar y pagar ${dinero(carrito.total)}`}
            </Boton>
          </div>
        </div>
      </div>
    </>
  )
}
