import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { categorias, usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Boton, Carga, Check, useAccion, useToast } from '../../components/ui'

const MAX = 6 // límite del API (InteresesIn)

export default function Intereses() {
  const { usuario, recargar } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [params] = useSearchParams()
  const bienvenida = params.get('bienvenida') === '1'
  const cats = useApi(() => categorias.listar(), [])
  const [sel, setSel] = useState(usuario.intereses.map((c) => c.id_categoria))
  const accion = useAccion()

  const alternar = (id) => {
    if (sel.includes(id)) return setSel(sel.filter((x) => x !== id))
    if (sel.length >= MAX) return toast(`Puedes elegir hasta ${MAX} intereses`)
    setSel([...sel, id])
  }

  const guardar = async () => {
    if (!sel.length) return accion.setError('Elige al menos un interés.')
    if (await accion.ejecutar(() => usuarios.intereses(sel), 'Preferencias guardadas')) {
      await recargar()
      navigate('/tienda')
    }
  }

  return (
    <div className="cd">
      <div className="pn" style={{ minHeight: 0, textAlign: 'center' }}>
        <h1>Elige tus intereses</h1>
        <p className="sub" style={{ margin: '8px 0 20px' }}>Obtén recomendaciones personalizadas según tus gustos (hasta {MAX}).</p>
        <Carga estado={cats}>
          {(lista) => (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              {lista.map((c) => (
                <button key={c.id_categoria} type="button" className="chp" aria-pressed={sel.includes(c.id_categoria)} onClick={() => alternar(c.id_categoria)}>
                  {sel.includes(c.id_categoria) && <Check />}
                  {c.nombre}
                </button>
              ))}
            </div>
          )}
        </Carga>
        <p className="fe" role="alert">{accion.error}</p>
        <div className="ac" style={{ justifyContent: 'center', marginTop: 24 }}>
          <Boton variante="g" disabled={accion.ocupado} onClick={guardar}>{bienvenida ? 'Guardar preferencias e ir al inicio' : 'Guardar cambios'}</Boton>
        </div>
      </div>
    </div>
  )
}
