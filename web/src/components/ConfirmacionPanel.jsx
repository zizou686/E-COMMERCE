import { useContext } from 'react'
import { ProveedorConfirmacionCliente, useConfirmacionCliente } from './ConfirmacionCliente'
import { ContextoConfirmacionPanel } from './contextoPanel'
export function useConfirmacionPanel() { return useContext(ContextoConfirmacionPanel) }
function Puente({ children }) {
  const confirmar = useConfirmacionCliente()
  return <ContextoConfirmacionPanel.Provider value={confirmar}>{children}</ContextoConfirmacionPanel.Provider>
}
export default function ConfirmacionPanel({ children }) {
  return <ProveedorConfirmacionCliente><Puente>{children}</Puente></ProveedorConfirmacionCliente>
}
