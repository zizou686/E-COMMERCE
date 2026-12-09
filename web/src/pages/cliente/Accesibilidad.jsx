import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { usuarios } from '../../api/endpoints'
import { Boton, useAccion } from '../../components/ui'
import { aplicarPreferencias } from '../../layouts/ClienteLayout'

const perfil = (edad) => (!edad ? 'Estándar' : edad < 12 ? 'Infantil guiado' : edad < 18 ? 'Juvenil' : edad < 60 ? 'Estándar' : 'Lectura fácil')

export default function Accesibilidad() {
  const { usuario, setUsuario } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const bienvenida = params.get('bienvenida') === '1'
  const prev = usuario.preferencias_interfaz ?? {}
  const [edad, setEdad] = useState(usuario.edad ?? '')
  const [p, setP] = useState({ tamano_letra: prev.tamano_letra ?? 'm', botones: prev.botones ?? 'n', contraste: prev.contraste ?? 'st' })
  const accion = useAccion()

  // Si sale de la pantalla sin guardar, se restauran las preferencias guardadas en el API.
  const guardadas = useRef(usuario.preferencias_interfaz)
  guardadas.current = usuario.preferencias_interfaz
  useEffect(() => () => aplicarPreferencias(guardadas.current), [])

  const elegir = (k, v) => {
    const nuevo = { ...p, [k]: v }
    setP(nuevo)
    aplicarPreferencias(nuevo) // vista previa inmediata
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
          <input className="fi" id="ea" type="number" min="1" max="120" placeholder="Ej. 28" value={edad} onChange={(e) => setEdad(e.target.value)} style={{ maxWidth: 160 }} />
          <small className="mu">Perfil asignado: {perfil(parseInt(edad, 10))}</small>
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
