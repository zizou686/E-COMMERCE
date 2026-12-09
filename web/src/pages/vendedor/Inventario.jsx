import { useState } from 'react'
import { useAuth } from '../../auth/AuthContext'
import { productos } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Campo, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'

const disponibilidad = (p) => (p.stock === 0 ? ['Agotado', 'bad'] : p.stock <= p.stock_minimo ? ['Bajo mínimo', 'wa'] : ['Disponible', 'ok'])

export default function Inventario() {
  const { usuario } = useAuth()
  const idV = usuario.vendedor?.id_vendedor
  const lista = useApi(() => productos.listar({ id_vendedor: idV, limit: 200 }), [idV])
  const accion = useAccion()
  const [sel, setSel] = useState(null)
  const [stock, setStock] = useState('')
  const [minimo, setMinimo] = useState('')

  const abrir = (p) => {
    setSel(p)
    setStock(String(p.stock))
    setMinimo(String(p.stock_minimo))
    accion.setError('')
  }

  const guardar = async () => {
    const s = parseInt(stock, 10)
    const m = parseInt(minimo, 10)
    if (!(s >= 0) || !(m >= 0)) return accion.setError('Escribe números válidos (0 o más).')
    if (await accion.ejecutar(() => productos.editar(sel.id_producto, { stock: s, stock_minimo: m }), `Stock de ${sel.nombre}: ${s}`)) {
      setSel(null)
      lista.recargar()
    }
  }

  return (
    <>
      <Encabezado titulo="Inventario" subtitulo="Consulta y controla las existencias de tus productos." />
      <Carga estado={lista}>
        {(filas) => {
          const bajos = filas.filter((p) => p.stock <= p.stock_minimo).length
          return (
            <>
              {bajos > 0 && (
                <div className="bn" role="status">
                  <b>{bajos} producto{bajos > 1 ? 's' : ''}</b> {bajos > 1 ? 'están' : 'está'} en o por debajo del stock mínimo.
                </div>
              )}
              <Panel>
                <Tabla
                  filas={filas}
                  clave={(p) => p.id_producto}
                  columnas={[
                    { titulo: 'Producto', celda: (p) => p.nombre },
                    {
                      titulo: 'Stock actual',
                      celda: (p) => (
                        <>
                          <b>{p.stock}</b>
                          <div className="br"><i style={{ width: `${Math.min(100, (p.stock / Math.max(p.stock_minimo * 3, 1)) * 100)}%` }} /></div>
                        </>
                      ),
                    },
                    { titulo: 'Stock mínimo', celda: (p) => p.stock_minimo },
                    { titulo: 'Disponibilidad', celda: (p) => { const [t, k] = disponibilidad(p); return <Chip tipo={k}>{t}</Chip> } },
                    { titulo: 'Estado', celda: (p) => <Chip estado={p.estado} /> },
                    { titulo: 'Acción', celda: (p) => <Boton onClick={() => abrir(p)}>{p.stock === 0 ? 'Registrar entrada' : 'Actualizar stock'}</Boton> },
                  ]}
                />
              </Panel>
            </>
          )
        }}
      </Carga>

      <Modal abierto={!!sel} alCerrar={() => setSel(null)} titulo="Actualizar stock">
        <p>{sel?.nombre}. Stock actual: {sel?.stock}.</p>
        <div className="fr">
          <Campo etiqueta="Nuevo stock" id="ns" type="number" min="0" step="1" value={stock} onChange={(e) => setStock(e.target.value)} />
          <Campo etiqueta="Stock mínimo" id="nm" type="number" min="0" step="1" value={minimo} onChange={(e) => setMinimo(e.target.value)} />
        </div>
        <p className="er" role="alert">{accion.error}</p>
        <div className="ac">
          <Boton variante="gy" onClick={() => setSel(null)}>Cancelar</Boton>
          <Boton variante="g" disabled={accion.ocupado} onClick={guardar}>Guardar</Boton>
        </div>
      </Modal>
    </>
  )
}
