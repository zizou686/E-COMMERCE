import { useAuth } from '../auth/AuthContext'
import { preferenciasEfectivas } from '../utils/adaptacion'

export default function AyudaCliente({ titulo = '¿Qué puedo hacer aquí?', children, siempre = false }) {
  const { usuario } = useAuth()
  const nivel = preferenciasEfectivas(usuario).guia_compra
  if (siempre || nivel === 'alta') return <aside className="ayuda-cliente"><b>{titulo}</b><div>{children}</div></aside>
  return <details className="ayuda-cliente"><summary>{nivel === 'media' ? titulo : 'Ayuda'}</summary><div>{children}</div></details>
}
