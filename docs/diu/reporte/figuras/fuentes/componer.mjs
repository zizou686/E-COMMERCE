// Composes the report figures (before/after side by side, with boxes and numbered notes)
// as HTML and renders them to PNG with Chromium (deviceScaleFactor 2).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'

const FIG = '/home/hanntcore/Interfaces/reporte/figuras'
const CAP = `${FIG}/capturas`
const SCR = '/tmp/claude-1000/-home-hanntcore/29ba9910-87cc-4058-a38f-73b713f99891/scratchpad/explora'
const W = 1500 // CSS width of the composite
const ROJO = '#D7263D', VERDE = '#1F9D55', AZUL = '#2563EB'

const url = (p) => pathToFileURL(p).href
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')

function panel(p, ancho) {
  const [cx, cy, cw, ch] = p.crop
  const s = ancho / cw
  const natW = p.natW / (p.dpr ?? 2)
  const cajas = (p.cajas ?? []).map(([x, y, w, h, n, c = ROJO]) =>
    `<div class="box" style="left:${(x - cx) * s - 5}px;top:${(y - cy) * s - 5}px;width:${w * s + 10}px;height:${h * s + 10}px;border-color:${c}">
       <span class="num" style="background:${c}">${n}</span></div>`).join('')
  const notas = (p.notas ?? []).map(([n, t, c = ROJO]) => `<li><span class="num s" style="background:${c}">${n}</span>${t}</li>`).join('')
  return `<div class="panel" style="width:${ancho}px">
    <div class="tag ${p.tipo ?? ''}">${p.etiqueta}</div>
    <div class="vista" style="width:${ancho}px;height:${ch * s}px">
      <img src="${url(p.src)}" style="width:${natW * s}px;left:${-cx * s}px;top:${-cy * s}px">${cajas}
    </div>
    ${p.texto ? `<pre class="arbol">${esc(p.texto)}</pre>` : ''}
    ${notas ? `<ol class="notas">${notas}</ol>` : ''}
  </div>`
}

const CSS = `
*{box-sizing:border-box} body{margin:0;font-family:"Plus Jakarta Sans",Helvetica,Arial,sans-serif;background:#fff;color:#1F2340}
.fig{width:${W}px;padding:18px;display:flex;gap:22px;align-items:flex-start;flex-wrap:wrap}
.panel{flex:none}
.tag{font-size:21px;font-weight:700;margin:0 0 8px;padding:6px 12px;border-radius:8px;background:#EAEBF4;display:inline-block}
.tag.antes{background:#FDE8EC;color:#8B1A2E}.tag.despues{background:#E6F6EC;color:#14532D}
.tag.boceto{background:#FFF4CC;color:#6B4E00}.tag.proto{background:#E0E7FF;color:#312E81}
.vista{position:relative;overflow:hidden;border:2px solid #C9CCDD;border-radius:6px}
.vista img{position:absolute;max-width:none}
.box{position:absolute;border:4px solid;border-radius:8px;box-shadow:0 0 0 2px rgba(255,255,255,.9)}
.num{position:absolute;right:-14px;top:-14px;width:34px;height:34px;border-radius:50%;color:#fff;font:700 20px/34px Helvetica,Arial,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff}
.num.s{position:static;display:inline-block;margin-right:10px;flex:none}
.notas{list-style:none;margin:10px 0 0;padding:0;font-size:20px;line-height:1.35}
.notas li{display:flex;align-items:flex-start;margin:7px 0}
.arbol{font:17px/1.35 "DejaVu Sans Mono",monospace;background:#F6F7FB;border:1px solid #E3E5F2;border-radius:6px;padding:10px 12px;margin:10px 0 0;white-space:pre-wrap}
.flecha{align-self:center;font-size:54px;color:#626579;flex:none}
`
const tam = (f) => { const d = fs.readFileSync(f); return [d.readUInt32BE(16), d.readUInt32BE(20)] }

function figura(paneles, { flechas = true, vertical = false } = {}) {
  if (vertical) flechas = false
  const n = paneles.length
  const ancho = vertical ? W - 36 : (W - 36 - (n - 1) * (flechas ? 112 : 22)) / n
  const partes = paneles.map((p) => { p.natW = tam(p.src)[0]; return panel(p, p.ancho ?? ancho) })
  return partes.join(flechas ? '<div class="flecha">→</div>' : '')
}

const med = JSON.parse(fs.readFileSync('/home/hanntcore/Interfaces/reporte/evidencias/capturas_mediciones.json', 'utf8'))
const recorta = (s, ini, fin) => { const i = s.indexOf(ini); return s.slice(i, fin ? s.indexOf(fin, i) : undefined).trimEnd() }
const VIEW = [0, 0, 1280, 800]

const FIGURAS = {
  // ---------- Etapas de diseño ----------
  evol_admin_inicio: figura([
    { src: `${SCR}/fig1/thumbnail.png`, dpr: 1, crop: [0, 0, 192, 108], tipo: 'boceto', etiqueta: 'Etapa 1 · Wireframe (Figma, 22-sep)', ancho: 721,
      notas: [['i', 'Miniatura incrustada en interfaces.fig; se amplió desde 400 px, por eso se ve borrosa.', '#6B4E00']] },
    { src: `${CAP}/proto/admin_inicio.png`, crop: VIEW, tipo: 'proto', etiqueta: 'Etapa 2 · Prototipo HTML', ancho: 721 },
    { src: `${CAP}/actual/A_inicio.png`, crop: VIEW, tipo: 'despues', etiqueta: 'Etapa 4 · Aplicación React (actual)', ancho: 721 },
  ], { flechas: false }),
  evol_pago: figura([
    { src: `${CAP}/proto/comprador_pago.png`, crop: [60, 80, 1180, 500], tipo: 'proto', etiqueta: 'Prototipo HTML',
      cajas: [[80, 96, 148, 48, 1], [105, 175, 566, 268, 2], [105, 495, 566, 56, 3]],
      notas: [['1', 'Empieza con un botón; no hay título de pantalla.'], ['2', 'Dirección escrita a mano en cada compra.'], ['3', 'Un solo método de pago.']] },
    { src: `${CAP}/actual/F2_pago.png`, crop: [60, 80, 1180, 500], tipo: 'despues', etiqueta: 'Aplicación React (actual)',
      cajas: [[80, 98, 276, 44, 1, VERDE], [105, 174, 566, 152, 2, VERDE], [105, 333, 420, 174, 3, VERDE]],
      notas: [['1', 'Encabezado «Confirmar envío y pago».', VERDE], ['2', 'Direcciones guardadas y «+ Agregar dirección».', VERDE], ['3', 'Cuatro métodos y aviso de pago simulado.', VERDE]] },
  ], { vertical: true }),
  evol_catalogo: figura([
    { src: `${CAP}/proto/comprador_catalogo.png`, crop: VIEW, tipo: 'proto', etiqueta: 'Prototipo HTML (datos simulados)' },
    { src: `${CAP}/actual/F2_catalogo.png`, crop: VIEW, tipo: 'despues', etiqueta: 'Aplicación React (datos del API)' },
  ], { vertical: true }),
  evol_accesibilidad: figura([
    { src: `${CAP}/proto/comprador_accesibilidad.png`, crop: VIEW, tipo: 'proto', etiqueta: 'Prototipo HTML' },
    { src: `${CAP}/actual/C_accesibilidad.png`, crop: VIEW, tipo: 'despues', etiqueta: 'Aplicación React (actual)' },
  ], { vertical: true }),
  // ---------- Mejoras de la evaluación (versión inicial vs. actual) ----------
  m1_producto_nuevo: figura([
    { src: `${CAP}/inicial/F3_errores_arriba.png`, crop: [250, 140, 1010, 520], tipo: 'antes', etiqueta: 'Antes · tras pulsar «Enviar a revisión»',
      cajas: [[275, 178, 950, 122, 1]],
      notas: [['1', 'Sin cambio visible: ningún campo se marca y el foco no se mueve.']] },
    { src: `${CAP}/actual/F3_errores_arriba.png`, crop: [250, 140, 1010, 520], tipo: 'despues', etiqueta: 'Después · mismo estado',
      cajas: [[275, 192, 950, 30, 1, VERDE], [275, 250, 950, 102, 2, VERDE], [275, 520, 950, 112, 3, VERDE]],
      notas: [['1', 'Nota de obligatorios (*) antes de llenar.', VERDE], ['2', 'Campo marcado, mensaje propio y foco en «Nombre».', VERDE], ['3', 'Categorías agrupadas (fieldset) con su error.', VERDE]] },
  ], { vertical: true }),
  m1_mensaje_final: figura([
    { src: `${CAP}/inicial/F3_errores_completa.png`, crop: [270, 1020, 980, 110], tipo: 'antes', etiqueta: 'Antes · único mensaje, al final del formulario (fuera de la vista inicial)',
      cajas: [[278, 1066, 400, 32, 1]] },
    { src: `${CAP}/actual/F3_errores_completa.png`, crop: [270, 1164, 980, 110], tipo: 'despues', etiqueta: 'Después · resumen al final, además de los mensajes por campo',
      cajas: [[278, 1210, 400, 32, 1, VERDE]] },
  ], { vertical: true }),
  m2_busqueda: figura([
    { src: `${CAP}/inicial/F2_busqueda.png`, crop: [60, 0, 1180, 570], tipo: 'antes', etiqueta: 'Antes · después de buscar «café» con Enter',
      cajas: [[181, 8, 528, 52, 1], [95, 371, 249, 189, 2]],
      notas: [['1', 'El buscador se vuelve a crear y pierde el foco (queda en body).'], ['2', 'La imagen es un enlace extra: 3 paradas de tabulación por tarjeta.']] },
    { src: `${CAP}/actual/F2_busqueda.png`, crop: [60, 0, 1180, 570], tipo: 'despues', etiqueta: 'Después · mismo estado',
      cajas: [[181, 8, 528, 52, 1, VERDE], [82, 148, 360, 30, 2, VERDE], [95, 371, 249, 189, 3, VERDE]],
      notas: [['1', 'El foco se queda en el buscador.', VERDE], ['2', '«1 producto para «café»» en role="status".', VERDE], ['3', 'Imagen fuera del orden de tabulación: 2 paradas.', VERDE]] },
  ], { vertical: true }),
  m3_pago: figura([
    { src: `${CAP}/inicial/F2_pago.png`, crop: [60, 70, 1180, 330], tipo: 'antes', etiqueta: 'Antes · pestaña: «E-COMERCE»',
      cajas: [[82, 97, 146, 46, 1]],
      notas: [['1', 'La pantalla empieza con un botón; no hay h1 (axe: page-has-heading-one).']] },
    { src: `${CAP}/actual/F2_pago.png`, crop: [60, 70, 1180, 330], tipo: 'despues', etiqueta: 'Después · pestaña: «Confirmar envío y pago · E-COMERCE»',
      cajas: [[82, 100, 272, 40, 1, VERDE]],
      notas: [['1', 'h1 «Confirmar envío y pago»; recibe el foco al llegar a la pantalla.', VERDE]] },
  ], { vertical: true }),
  m4_lighthouse: figura([
    { src: '/home/hanntcore/Interfaces/reporte/evidencias/lighthouse_2026-11-30/lh_antes_F2-4_carrito.png', dpr: 1, crop: [150, 0, 800, 780], tipo: 'antes', etiqueta: 'Antes · Lighthouse 13.6, Carrito' },
    { src: '/home/hanntcore/Interfaces/reporte/evidencias/lighthouse_2026-11-30/lh_despues_F2-4_carrito.png', dpr: 1, crop: [150, 0, 800, 780], tipo: 'despues', etiqueta: 'Después · mismo informe' },
  ], { flechas: false }),
  m5_login: figura([
    { src: `${CAP}/inicial/F1_login_error.png`, crop: [400, 250, 480, 300], tipo: 'antes', etiqueta: 'Antes · contraseña incorrecta',
      texto: recorta(med.inicial.aria_login_error, '- textbox "Correo"', '- button "Iniciar') },
    { src: `${CAP}/actual/F1_login_error.png`, crop: [400, 250, 480, 300], tipo: 'despues', etiqueta: 'Después · mismo estado',
      texto: recorta(med.actual.aria_login_error, '- textbox "Correo"', '- button "Iniciar').replace(/\n {2}/g, '\n') },
  ], { flechas: false }),
  m5_carrito: figura([
    { src: `${CAP}/inicial/F2_carrito.png`, crop: [60, 180, 1160, 180], tipo: 'antes', etiqueta: 'Antes · Carrito',
      texto: '- columnheader  (vacío)\n- button "Quitar"' },
    { src: `${CAP}/actual/F2_carrito.png`, crop: [60, 180, 1160, 180], tipo: 'despues', etiqueta: 'Después · mismo estado',
      texto: '- columnheader "Acciones"  (solo para lector)\n- button "Quitar Café de olla 500g"' },
  ], { vertical: true }),
  m6_bienvenida: figura([
    { src: `${CAP}/inicial/M6_bienvenida_68.png`, crop: [260, 90, 780, 560], tipo: 'antes', etiqueta: 'Antes · comprador nuevo de 68 años',
      cajas: [[283, 266, 230, 22, 1], [283, 318, 436, 202, 2]],
      notas: [['1', 'El perfil solo se nombra («Lectura fácil»); no cambia nada.'], ['2', 'Letra, botones y contraste quedan en los valores estándar.']] },
    { src: `${CAP}/actual/M6_registro_a_bienvenida_68.png`, crop: [180, 110, 880, 620], tipo: 'despues', etiqueta: 'Después · mismo comprador, recién registrado',
      cajas: [[212, 340, 812, 22, 1, VERDE], [212, 403, 630, 294, 2, VERDE]],
      notas: [['1', 'Perfil «Accesible (60 años o más)» y aviso de lo que se ajustó.', VERDE], ['2', 'Ya aplicados: letra grande, botones grandes, alto contraste.', VERDE]] },
  ], { vertical: true }),
  m6_catalogo: figura([
    { src: `${CAP}/inicial/M6_catalogo_68.png`, crop: [0, 0, 1280, 620], tipo: 'antes', etiqueta: 'Antes · catálogo del comprador de 68 años',
      notas: [['i', 'Letra mediana, botones estándar, contraste estándar.']] },
    { src: `${CAP}/actual/M6_catalogo_68.png`, crop: [0, 0, 1280, 620], tipo: 'despues', etiqueta: 'Después · mismo comprador, sin ajustes manuales',
      notas: [['i', 'Se aplica el perfil del API: letra grande, botones grandes, alto contraste.', VERDE]] },
  ], { vertical: true }),
}

// Main screens (section 3) and journeys: simple grids without annotations
const grid = (items) => figura(items.map(([src, etiqueta]) => ({ src, crop: VIEW, etiqueta, ancho: 721 })), { flechas: false })
Object.assign(FIGURAS, {
  pantallas_comprador: grid([[`${CAP}/actual/F2_catalogo.png`, 'Catálogo'], [`${CAP}/actual/F2_producto.png`, 'Detalle de producto'], [`${CAP}/actual/C_mis_pedidos.png`, 'Mis pedidos'], [`${CAP}/actual/C_catalogo_alto_contraste.png`, 'Catálogo en alto contraste, letra y botones grandes']]),
  pantallas_vendedor: grid([[`${CAP}/actual/V_panel.png`, 'Panel principal'], [`${CAP}/actual/F3_mis_productos.png`, 'Productos'], [`${CAP}/actual/V_pedidos.png`, 'Pedidos'], [`${CAP}/actual/V_ventas.png`, 'Ventas y estadísticas']]),
  pantallas_admin: grid([[`${CAP}/actual/A_inicio.png`, 'Inicio'], [`${CAP}/actual/A_productos.png`, 'Productos (aprobar / rechazar)'], [`${CAP}/actual/A_pedidos.png`, 'Pedidos'], [`${CAP}/actual/A_vendedores.png`, 'Vendedores']]),
  recorrido_f1: figura([
    { src: `${CAP}/actual/F1_login.png`, crop: [380, 120, 520, 560], etiqueta: '1 · Escribe correo y contraseña' },
    { src: `${CAP}/actual/F1_login_error.png`, crop: [380, 120, 520, 560], etiqueta: '2 · Error: campos marcados' },
    { src: `${CAP}/actual/F2_catalogo.png`, crop: VIEW, etiqueta: '3 · Llega al catálogo', ancho: 560 },
  ]),
  recorrido_f2: grid([[`${CAP}/actual/F2_busqueda.png`, '1 · Busca «café»'], [`${CAP}/actual/F2_producto.png`, '2 · Abre el producto y lo agrega'], [`${CAP}/actual/F2_carrito.png`, '3 · Revisa el carrito'], [`${CAP}/actual/F2_pago.png`, '4 · Confirma envío y pago']]),
  recorrido_f3: figura([
    { src: `${CAP}/actual/F3_mis_productos.png`, crop: VIEW, etiqueta: '1 · Productos → «Agregar producto»' },
    { src: `${CAP}/actual/F3_errores_arriba.png`, crop: VIEW, etiqueta: '2 · Envía incompleto: ve qué falta' },
  ]),
})

const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const ctx = await b.newContext({ viewport: { width: W, height: 800 }, deviceScaleFactor: 2 })
const page = await ctx.newPage()
const solo = process.argv.slice(2)
for (const [nombre, cuerpo] of Object.entries(FIGURAS)) {
  if (solo.length && !solo.includes(nombre)) continue
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><style>${CSS}</style><body><div class="fig" id="f">${cuerpo}</div></body></html>`
  const tmp = `${FIG}/fuentes/${nombre}.html`
  fs.writeFileSync(tmp, html)
  await page.goto(url(tmp)); await page.waitForTimeout(150)
  await page.locator('#f').screenshot({ path: `${FIG}/fig_${nombre}.png` })
  console.log('ok', nombre)
}
await b.close()
