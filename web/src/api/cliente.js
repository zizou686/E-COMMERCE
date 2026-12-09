/**
 * Cliente HTTP único para hablar con el API REST.
 *
 * Seguridad:
 *  - El token de sesión vive en una cookie HttpOnly que pone el API. Este código NUNCA lo lee ni lo guarda
 *    (nada de localStorage/sessionStorage), así un script inyectado (XSS) no puede robarlo.
 *  - `credentials: 'same-origin'`: la cookie solo viaja a nuestro propio origen (/api lo reenvía Vite o el servidor).
 *  - Cabecera X-Requested-With en todas las peticiones: el API la exige en escrituras con cookie (protección CSRF).
 *  - Los valores que van en la URL se codifican con encodeURIComponent / URLSearchParams (sin concatenar a mano).
 *  - Tiempo máximo de espera para no dejar la interfaz colgada.
 */

export const API_BASE = '/api/v1'
const TIEMPO_MAXIMO_MS = 20000

/** Error con el formato application/problem+json del API: { status, title, detail, errors[] } */
export class ApiError extends Error {
  constructor(status, detail, errores = [], codigo = null) {
    super(typeof detail === 'string' ? detail : 'Ocurrió un error')
    this.status = status
    this.errores = errores
    this.codigo = codigo // 'red' | 'tiempo' | null
  }
}

/** Segmento de ruta seguro: /productos/${id(x)} */
export const id = (v) => encodeURIComponent(String(v))

function construirUrl(ruta, params) {
  const url = API_BASE + ruta
  if (!params) return url
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.append(k, String(v))
  }
  const s = qs.toString()
  return s ? `${url}?${s}` : url
}

async function peticion(metodo, ruta, { cuerpo, params } = {}) {
  const ctrl = new AbortController()
  const temporizador = setTimeout(() => ctrl.abort(), TIEMPO_MAXIMO_MS)
  let resp
  try {
    resp = await fetch(construirUrl(ruta, params), {
      method: metodo,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json, application/problem+json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: ctrl.signal,
      cache: 'no-store',
    })
  } catch (e) {
    if (e.name === 'AbortError') throw new ApiError(504, 'El servidor tardó demasiado en responder.', [], 'tiempo')
    throw new ApiError(0, 'No pudimos comunicarnos con el servidor. Revisa tu conexión.', [], 'red')
  } finally {
    clearTimeout(temporizador)
  }

  if (resp.status === 204) return null
  const tipo = resp.headers.get('content-type') || ''
  const datos = tipo.includes('json') ? await resp.json().catch(() => null) : null

  if (!resp.ok) {
    // Avisamos a la app (AuthContext) para que muestre "Tu sesión expiró".
    // No se avisa cuando falla el propio inicio de sesión ni la consulta inicial de "¿hay sesión?".
    if (resp.status === 401 && ruta !== '/sesiones' && ruta !== '/usuarios/me') {
      window.dispatchEvent(new Event('sesion-expirada'))
    }
    const detalle = datos?.detail ?? mensajePorEstado(resp.status)
    throw new ApiError(resp.status, typeof detalle === 'string' ? detalle : mensajePorEstado(resp.status), datos?.errors ?? [])
  }
  return datos
}

function mensajePorEstado(s) {
  if (s === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.'
  if (s === 403) return 'No tienes permiso para realizar esta acción.'
  if (s === 404) return 'No encontramos lo que buscas.'
  if (s === 429) return 'Demasiados intentos. Espera unos minutos.'
  if (s >= 500) return 'Ocurrió un error en el servidor. Inténtalo de nuevo.'
  return 'La solicitud no es válida.'
}

/** Mensaje legible para mostrar al usuario, incluyendo errores de validación campo por campo. */
export function mensajeDeError(e) {
  if (!(e instanceof ApiError)) return 'Ocurrió un error inesperado.'
  if (e.errores?.length) {
    return e.message + ': ' + e.errores.map((x) => `${String(x.campo).replace(/^body\./, '')} (${x.mensaje})`).join('; ')
  }
  return e.message
}

export const api = {
  get: (ruta, params) => peticion('GET', ruta, { params }),
  post: (ruta, cuerpo) => peticion('POST', ruta, { cuerpo: cuerpo ?? {} }),
  put: (ruta, cuerpo) => peticion('PUT', ruta, { cuerpo }),
  patch: (ruta, cuerpo) => peticion('PATCH', ruta, { cuerpo }),
  del: (ruta) => peticion('DELETE', ruta),
}
