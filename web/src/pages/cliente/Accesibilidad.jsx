import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { usuarios } from '../../api/endpoints'
import { Boton, useAccion } from '../../components/ui'
import { aplicarPreferencias } from '../../layouts/ClienteLayout'
import { NOMBRE_PERFIL, perfilPorEdad, preferenciasEfectivas, preferenciasPorEdad } from '../../utils/adaptacion'

export default function Accesibilidad() {
  const { usuario, setUsuario } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const bienvenida = params.get('bienvenida') === '1'
  const [edad, setEdad] = useState(usuario.edad ?? '')
  // Parte del perfil por edad (calculado por el API) más lo que el comprador ya eligió a mano.
  const [p, setP] = useState(() => preferenciasEfectivas(usuario))
  // Grupos que el comprador cambió a mano: ya no los mueve el perfil por edad.
  const elegidos = useRef(new Set(Object.keys(usuario.preferencias_interfaz ?? {})))
  const accion = useAccion()

  // Si sale de la pantalla sin guardar, se restauran las preferencias guardadas en el API.
  const guardadas = useRef(preferenciasEfectivas(usuario))
  guardadas.current = preferenciasEfectivas(usuario)
  useEffect(() => () => aplicarPreferencias(guardadas.current), [])

  const elegir = (k, v) => {
    elegidos.current.add(k)
    const nuevo = { ...p, [k]: v }
    setP(nuevo)
    aplicarPreferencias(nuevo) // vista previa inmediata
  }

  // Al escribir la edad se aplica su perfil a los grupos que el comprador no ha cambiado (vista previa inmediata).
  const cambiarEdad = (valor) => {
    setEdad(valor)
    const n = parseInt(valor, 10)
    if (!(n >= 1 && n <= 120)) return
    const delPerfil = preferenciasPorEdad(n)
    const nuevo = { ...p }
    for (const k of Object.keys(delPerfil)) if (!elegidos.current.has(k)) nuevo[k] = delPerfil[k]
    setP(nuevo)
    aplicarPreferencias(nuevo)
  }

  const guardar = async () => {
    const n = parseInt(edad, 10)
    if (!(n >= 1 && n <= 120)) return accion.setError('Escribe tu edad (1 a 120) para continuar.')
    const ok = await accion.ejecutar(async () => {
      await usuarios.preferencias(p)
      setUsuario(await usuarios.actualizarYo({ edad: n }))
    }, bienvenida ? null : 'Ajustes guardados')
    if (ok) navigate(bienvenida ? '/tienda/intereses?bienvenida=1' : '/tienda')
  }

  const Grupo = ({ titulo, k, opciones }) => (
    <>
      <p className="lbl">{titulo}</p>
      <div className="seg" role="group" aria-label={titulo}>
        {opciones.map(([v, t]) => (
          <Boton key={v} variante={p[k] === v ? 'g' : 't'} aria-pressed={p[k] === v} onClick={() => elegir(k, v)}>{t}</Boton>
        ))}
      </div>
    </>
  )

  return (
    <div className="cd">
      <div className="pn" style={{ minHeight: 0 }}>
        <h1>Personaliza tu experiencia de lectura y navegación</h1>
        <p className="sub" style={{ margin: '8px 0 20px' }}>Ajusta la interfaz según tus necesidades visuales e ingresa tu edad para adaptar el catálogo.</p>
        <div className="fg">
          <label htmlFor="ea">Tu edad (para adaptar la interfaz automáticamente)</label>
          <input className="fi" id="ea" type="number" min="1" max="120" placeholder="Ej. 28" value={edad} onChange={(e) => cambiarEdad(e.target.value)} style={{ maxWidth: 160 }} />
          <small className="mu" role="status">Perfil asignado: {NOMBRE_PERFIL[perfilPorEdad(parseInt(edad, 10))]}. Ajustamos letra, botones y contraste según tu edad; puedes cambiarlos abajo.</small>
        </div>
        {Grupo({ titulo: 'Tamaño de letra (texto)', k: 'tamano_letra', opciones: [['s', 'Pequeño'], ['m', 'Mediano (normal)'], ['l', 'Grande']] })}
        {Grupo({ titulo: 'Tamaño de botones e interacción', k: 'botones', opciones: [['n', 'Estándar'], ['g', 'Grande y accesible']] })}
        {Grupo({ titulo: 'Modo de contraste', k: 'contraste', opciones: [['st', 'Estándar'], ['hc', 'Alto contraste'], ['wm', 'Lectura clara (cálido)']] })}
        <p className="fe" role="alert" style={{ textAlign: 'center' }}>{accion.error}</p>
        <div className="ac" style={{ justifyContent: 'center', marginTop: 24 }}>
          <Boton variante="g" disabled={accion.ocupado} onClick={guardar}>{bienvenida ? 'Confirmar y continuar →' : 'Guardar cambios'}</Boton>
        </div>
      </div>
    </div>
  )
}
