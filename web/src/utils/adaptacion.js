export const NOMBRE_PERFIL = {
  INFANTIL: 'Infantil (menos de 12 años)', JUVENIL: 'Juvenil (12 a 17 años)',
  ESTANDAR: 'Estándar (18 a 59 años)', ACCESIBLE: 'Accesible (60 años o más)',
}
export function perfilPorEdad(edad) {
  if (!(edad >= 1)) return 'ESTANDAR'
  if (edad < 12) return 'INFANTIL'
  if (edad < 18) return 'JUVENIL'
  return edad < 60 ? 'ESTANDAR' : 'ACCESIBLE'
}
const PRESENTACION = {
  INFANTIL: { tamano_texto: 'grande', tamano_botones: 'grande', contraste: 'alto', densidad: 'baja', productos_por_pagina: 6, info_tarjeta: 'basica', guia_compra: 'alta' },
  JUVENIL: { tamano_texto: 'medio', tamano_botones: 'medio', contraste: 'normal', densidad: 'media', productos_por_pagina: 18, info_tarjeta: 'completa', guia_compra: 'media' },
  ESTANDAR: { tamano_texto: 'medio', tamano_botones: 'medio', contraste: 'normal', densidad: 'media', productos_por_pagina: 24, info_tarjeta: 'completa', guia_compra: 'minima' },
  ACCESIBLE: { tamano_texto: 'grande', tamano_botones: 'grande', contraste: 'alto', densidad: 'baja', productos_por_pagina: 8, info_tarjeta: 'basica', guia_compra: 'alta' },
}
const LETRA = { grande: 'l', medio: 'm', pequeno: 's' }
const BOTONES = { grande: 'g', medio: 'n' }
const CONTRASTE = { alto: 'hc', normal: 'st' }
export const OPCIONES = {
  tamano_letra: ['s', 'm', 'l'], botones: ['n', 'g'], contraste: ['st', 'hc', 'wm'],
  densidad: ['baja', 'media'], productos_por_pagina: [6, 8, 18, 24],
  info_tarjeta: ['basica', 'completa'], guia_compra: ['alta', 'media', 'minima'],
}
export function preferenciasValidas(p = {}) {
  return Object.fromEntries(Object.entries(OPCIONES).filter(([k, valores]) => valores.includes(p?.[k])).map(([k]) => [k, p[k]]))
}
export function preferenciasDePerfil(perfil = {}) {
  return {
    tamano_letra: LETRA[perfil.tamano_texto] ?? 'm', botones: BOTONES[perfil.tamano_botones] ?? 'n',
    contraste: CONTRASTE[perfil.contraste] ?? (OPCIONES.contraste.includes(perfil.contraste) ? perfil.contraste : 'st'),
    densidad: OPCIONES.densidad.includes(perfil.densidad) ? perfil.densidad : 'media',
    productos_por_pagina: OPCIONES.productos_por_pagina.includes(perfil.productos_por_pagina) ? perfil.productos_por_pagina : 24,
    info_tarjeta: OPCIONES.info_tarjeta.includes(perfil.info_tarjeta) ? perfil.info_tarjeta : 'completa',
    guia_compra: OPCIONES.guia_compra.includes(perfil.guia_compra) ? perfil.guia_compra : 'minima',
  }
}
export const preferenciasPorEdad = (edad) => preferenciasDePerfil(PRESENTACION[perfilPorEdad(edad)])
export function preferenciasEfectivas(usuario) {
  if (!usuario) return preferenciasPorEdad(null)
  // El API fusiona las preferencias manuales; null significa volver al valor por edad en esta interfaz.
  const perfil = { ...PRESENTACION[perfilPorEdad(usuario.edad)], ...Object.fromEntries(Object.entries(usuario.perfil_adaptacion ?? {}).filter(([, v]) => v != null)) }
  return { ...preferenciasDePerfil(perfil), ...preferenciasValidas(usuario.preferencias_interfaz) }
}
