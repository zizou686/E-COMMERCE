export const dinero = (n) =>
  '$' + Number(n ?? 0).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export const fecha = (iso) => (iso ? new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' }) : '—')
export const fechaHora = (iso) => (iso ? new Date(iso).toLocaleString('es-MX') : '—')

/** Estados del API → texto y color de la etiqueta (chip). */
const ESTADOS = {
  // pedidos
  PENDIENTE_ENTREGA: ['Pendiente de entrega', 'wa'],
  EN_PREPARACION: ['En preparación', 'wa'],
  LISTO_PARA_ENVIO: ['Listo para envío', 'in'],
  ENVIADO: ['Enviado', 'in'],
  ENTREGADO: ['Entregado', 'ok'],
  CANCELADO: ['Cancelado', 'bad'],
  // productos
  BORRADOR: ['Borrador', 'ia'],
  PENDIENTE_REVISION: ['Pendiente de revisión', 'wa'],
  ACTIVO: ['Activo', 'ok'],
  AGOTADO: ['Agotado', 'bad'],
  INACTIVO: ['Inactivo', 'ia'],
  RECHAZADO: ['Rechazado', 'bad'],
  // usuarios / vendedores
  SUSPENDIDO: ['Suspendido', 'bad'],
  // incidencias
  ABIERTA: ['Abierta', 'bad'],
  RESUELTA: ['Resuelta', 'ok'],
  // pagos / envíos
  PENDIENTE: ['Pendiente', 'wa'],
  CONFIRMADO: ['Confirmado', 'ok'],
  PAGADO: ['Pagado', 'ok'],
  EN_TRANSITO: ['En tránsito', 'in'],
}

export const textoEstado = (e) => ESTADOS[e]?.[0] ?? String(e ?? '').replaceAll('_', ' ').toLowerCase()
export const colorEstado = (e) => ESTADOS[e]?.[1] ?? 'ia'

export const iniciales = (nombre = '') =>
  nombre
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export const nombreCompleto = (u) => [u?.nombre, u?.apellidos].filter(Boolean).join(' ')

/** Solo se muestran imágenes con URL https:// (evita javascript:, data: arbitrario y contenido mixto http). */
export const imagenSegura = (url) => (typeof url === 'string' && /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : null)
