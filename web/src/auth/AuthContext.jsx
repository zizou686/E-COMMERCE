import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { sesiones, usuarios } from '../api/endpoints'

/**
 * Estado de sesión de la app.
 * El "quién soy" siempre se pregunta al API (GET /usuarios/me): el rol que se usa para mostrar pantallas
 * sale del servidor, no de algo que el usuario pueda editar en el navegador. Aun así, la seguridad real
 * está en el API: cada endpoint vuelve a comprobar el rol. Ocultar botones en React es solo comodidad.
 */
const AuthContext = createContext(null)

export const ROL = { ADMIN: 'ADMINISTRADOR', VENDEDOR: 'VENDEDOR', COMPRADOR: 'COMPRADOR' }

export function rolPrincipal(usuario) {
  const r = usuario?.roles ?? []
  if (r.includes(ROL.ADMIN)) return ROL.ADMIN
  if (r.includes(ROL.VENDEDOR)) return ROL.VENDEDOR
  if (r.includes(ROL.COMPRADOR)) return ROL.COMPRADOR
  return null
}

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [expirada, setExpirada] = useState(false)

  const recargar = useCallback(async () => {
    try {
      const u = await usuarios.yo()
      setUsuario(u)
      return u
    } catch {
      setUsuario(null)
      return null
    }
  }, [])

  // ¿Ya hay una sesión (cookie) válida al abrir la página?
  useEffect(() => {
    recargar().finally(() => setCargando(false))
  }, [recargar])

  // El cliente HTTP avisa cuando el API responde 401 en medio del uso.
  useEffect(() => {
    const alExpirar = () => {
      setUsuario(null)
      setExpirada(true)
    }
    window.addEventListener('sesion-expirada', alExpirar)
    return () => window.removeEventListener('sesion-expirada', alExpirar)
  }, [])

  const iniciarSesion = async (correo, contrasena, rol) => {
    await sesiones.iniciar(correo, contrasena, rol) // el API pone la cookie HttpOnly; el token no se guarda aquí
    setExpirada(false)
    const u = await recargar()
    if (!u) throw new Error('No se pudo cargar tu perfil')
    return u
  }

  const cerrarSesion = async () => {
    try {
      await sesiones.cerrar()
    } finally {
      setUsuario(null)
      setExpirada(false)
    }
  }

  return (
    <AuthContext.Provider
      value={{ usuario, setUsuario, rol: rolPrincipal(usuario), cargando, expirada, setExpirada, iniciarSesion, cerrarSesion, recargar }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
