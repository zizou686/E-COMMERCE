import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Carga datos del API: const { datos, error, cargando, recargar } = useApi(() => productos.listar(), [dep])
 * Ignora respuestas que llegan tarde si el componente ya cambió de parámetros o se desmontó.
 */
export function useApi(fn, deps = []) {
  const [estado, setEstado] = useState({ datos: null, error: null, cargando: true })
  const turno = useRef(0)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const ejecutar = useCallback(fn, deps)

  const recargar = useCallback(async () => {
    const mio = ++turno.current
    setEstado((s) => ({ ...s, cargando: true, error: null }))
    try {
      const datos = await ejecutar()
      if (mio === turno.current) setEstado({ datos, error: null, cargando: false })
    } catch (error) {
      if (mio === turno.current) setEstado({ datos: null, error, cargando: false })
    }
  }, [ejecutar])

  useEffect(() => {
    recargar()
    return () => {
      turno.current++
    }
  }, [recargar])

  return { ...estado, recargar }
}
