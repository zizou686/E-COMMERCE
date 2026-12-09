/**
 * Adaptación automática de la interfaz según la edad del comprador.
 *
 * El API calcula `perfil_adaptacion` a partir de la edad (services/usuario_service.py → perfil_adaptacion).
 * Aquí se traduce ese perfil a las tres preferencias que la interfaz sabe aplicar (letra, botones y contraste).
 * Lo que el comprador elige a mano (`preferencias_interfaz`) siempre tiene prioridad sobre el perfil.
 */

export const NOMBRE_PERFIL = {
  INFANTIL: 'Infantil (menos de 12 años)',
  JUVENIL: 'Juvenil (12 a 17 años)',
  ESTANDAR: 'Estándar (18 a 59 años)',
  ACCESIBLE: 'Accesible (60 años o más)',
}

/** Mismos rangos que perfil_adaptacion() del API; se usa para la vista previa mientras se escribe la edad. */
export function perfilPorEdad(edad) {
  if (!(edad >= 1)) return 'ESTANDAR'
  if (edad < 12) return 'INFANTIL'
  if (edad < 18) return 'JUVENIL'
  if (edad < 60) return 'ESTANDAR'
  return 'ACCESIBLE'
}

/** Valores de presentación de cada perfil (los mismos que devuelve el API en perfil_adaptacion). */
const PRESENTACION = {
  INFANTIL: { tamano_texto: 'grande', tamano_botones: 'grande', contraste: 'alto' },
  JUVENIL: { tamano_texto: 'medio', tamano_botones: 'medio', contraste: 'normal' },
  ESTANDAR: { tamano_texto: 'medio', tamano_botones: 'medio', contraste: 'normal' },
  ACCESIBLE: { tamano_texto: 'grande', tamano_botones: 'grande', contraste: 'alto' },
}

const LETRA = { grande: 'l', medio: 'm', pequeno: 's' }
const BOTONES = { grande: 'g', medio: 'n' }
const CONTRASTE = { alto: 'hc', normal: 'st' }

/** Traduce un perfil del API ({tamano_texto, tamano_botones, contraste}) a las claves de la interfaz. */
export function preferenciasDePerfil(perfil = {}) {
  return {
    tamano_letra: LETRA[perfil.tamano_texto] ?? 'm',
    botones: BOTONES[perfil.tamano_botones] ?? 'n',
    // Si el comprador ya guardó un contraste, el API lo mezcla en el perfil con su valor de interfaz (st/hc/wm).
    contraste: CONTRASTE[perfil.contraste] ?? (['st', 'hc', 'wm'].includes(perfil.contraste) ? perfil.contraste : 'st'),
  }
}

/** Preferencias del perfil que corresponde a una edad (para la vista previa en la pantalla de accesibilidad). */
export const preferenciasPorEdad = (edad) => preferenciasDePerfil(PRESENTACION[perfilPorEdad(edad)])

/** Lo que se aplica de verdad: el perfil por edad y, encima, lo que el comprador eligió a mano. */
export function preferenciasEfectivas(usuario) {
  if (!usuario) return {}
  const base = usuario.perfil_adaptacion ? preferenciasDePerfil(usuario.perfil_adaptacion) : preferenciasPorEdad(usuario.edad)
  const manual = usuario.preferencias_interfaz ?? {}
  const elegido = Object.fromEntries(['tamano_letra', 'botones', 'contraste'].filter((k) => manual[k]).map((k) => [k, manual[k]]))
  return { ...base, ...elegido }
}
