// axe-core sobre la versión inicial y la actual (mismos estados), y cajas de los elementos a anotar.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')
const AXE_VER = require('axe-core/package.json').version

const EV = '/home/hanntcore/Interfaces/reporte/evidencias'
const ENV = fs.readFileSync('/home/hanntcore/Interfaces/ecommerce_api_rest/.env', 'utf8')
const CUENTAS = {
  comprador: ['comprador.demo@ejemplo.com', 'Comp-x6nS33_b4w_M'],
  vendedor: ['vendedor.demo@ejemplo.com', 'Vend-0zODBUdh4fr1'],
}
const VERS = { inicial: 'http://localhost:4174', actual: 'http://localhost:4173' }
const VP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-MX', bypassCSP: true }
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const espera = (p) => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(400))
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

async function axe(p) {
  await p.addScriptTag({ content: AXE })
  return p.evaluate((tags) => window.axe.run(document, { runOnly: { type: 'tag', values: tags } }), TAGS)
}
async function caja(p, sel) {
  const l = p.locator(sel).first()
  if (!(await l.count())) return null
  const r = await l.boundingBox()
  return r && { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }
}
async function sesion(ver, rol) {
  const ctx = await b.newContext(VP); const p = await ctx.newPage()
  await p.goto(VERS[ver] + '/login'); await espera(p)
  await p.fill('input[type=email]', CUENTAS[rol][0]); await p.fill('input[type=password]', CUENTAS[rol][1])
  await p.click('button[type=submit]'); await p.waitForURL((u) => !u.pathname.startsWith('/login')); await espera(p)
  return p
}

const resumen = { fecha: new Date().toISOString(), axe: AXE_VER, etiquetas: TAGS, viewport: '1280x800', versiones: {} }
const cajas = {}
for (const ver of (process.env.VERSIONES ?? 'inicial,actual').split(',')) {
  const R = (resumen.versiones[ver] = {}); const C = (cajas[ver] = {})
  fs.mkdirSync(`${EV}/axe_${ver}`, { recursive: true })
  const guardar = async (p, n) => {
    const r = await axe(p)
    fs.writeFileSync(`${EV}/axe_${ver}/${n}.json`, JSON.stringify({ url: r.url, timestamp: r.timestamp, violations: r.violations, passes: r.passes.length, incomplete: r.incomplete.map((x) => x.id) }, null, 1))
    R[n] = r.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`)
  }
  { // Login
    const ctx = await b.newContext(VP); const p = await ctx.newPage()
    await p.goto(VERS[ver] + '/login'); await espera(p); await guardar(p, 'F1_login')
    await p.fill('input[type=email]', 'no.existe@ejemplo.com'); await p.fill('input[type=password]', 'incorrecta-123')
    await p.click('button[type=submit]'); await p.waitForTimeout(900); await guardar(p, 'F1_login_error')
    C.login_mensaje = await caja(p, '[role=alert]:not(:empty)')
    C.login_mostrar = await caja(p, 'button:has-text("Mostrar")')
    await ctx.close()
  }
  { // Comprador
    const p = await sesion(ver, 'comprador')
    await p.goto(VERS[ver] + '/tienda'); await espera(p); await guardar(p, 'F2_catalogo')
    await p.fill('input[type=search]', 'café'); await p.press('input[type=search]', 'Enter'); await espera(p)
    await guardar(p, 'F2_busqueda')
    C.buscador = await caja(p, 'input[type=search]')
    C.estado_busqueda = await caja(p, 'main [role=status]:not(:empty)')
    C.tarjeta_imagen = await caja(p, 'main a.ph, main .ph')
    await p.goto(VERS[ver] + '/tienda/producto/6'); await espera(p); await guardar(p, 'F2_producto')
    await p.getByRole('button', { name: 'Agregar al carrito' }).first().click(); await p.waitForTimeout(900)
    await p.goto(VERS[ver] + '/tienda/carrito'); await espera(p); await guardar(p, 'F2_carrito')
    C.quitar = await caja(p, 'button:has-text("Quitar")')
    await p.goto(VERS[ver] + '/tienda/pago'); await espera(p); await guardar(p, 'F2_pago')
    C.pago_h1 = await caja(p, 'main h1')
    C.pago_volver = await caja(p, 'button:has-text("Volver al carrito"), a:has-text("Volver al carrito")')
    await p.goto(VERS[ver] + '/tienda/carrito'); await espera(p)
    await p.getByRole('button', { name: /Quitar/ }).first().click(); await p.waitForTimeout(800)
    R.carrito_final = await p.evaluate(() => fetch('/api/v1/carrito').then((r) => r.json()))
    await p.context().close()
  }
  { // Vendedor
    const p = await sesion(ver, 'vendedor')
    await p.goto(VERS[ver] + '/vendedor/productos'); await espera(p); await guardar(p, 'F3_mis_productos')
    await p.goto(VERS[ver] + '/vendedor/productos/nuevo'); await espera(p); await guardar(p, 'F3_producto_nuevo')
    await p.getByRole('button', { name: 'Enviar a revisión' }).click(); await p.waitForTimeout(800)
    await guardar(p, 'F3_producto_nuevo_errores')
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200)
    C.nota_obligatorios = await caja(p, 'p:has-text("Los campos con *")')
    C.nombre = await caja(p, '#fn')
    C.nombre_error = await caja(p, '#fn ~ *:has-text("Escribe el nombre")')
    C.categorias = await caja(p, 'fieldset')
    C.form_mensaje_general = await caja(p, 'p:has-text("Escribe al menos nombre")')
    // Mensaje general en página completa (coordenadas del documento)
    C.form_mensaje_general_doc = await p.evaluate(() => {
      const e = [...document.querySelectorAll('p,div,span')].find((x) => /Escribe al menos nombre|Revisa los \d+ campos/.test(x.textContent) && x.children.length === 0)
      if (!e) return null
      const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height), texto: e.textContent }
    })
    await p.context().close()
  }
}
const fusiona = (f, nuevo, k) => { const prev = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; fs.writeFileSync(f, JSON.stringify(k ? { ...prev, ...nuevo, [k]: { ...(prev[k] ?? {}), ...nuevo[k] } } : { ...prev, ...nuevo }, null, 1)) }
fusiona(`${EV}/axe_resumen_2026-12-02.json`, resumen, 'versiones')
fusiona(`${EV}/cajas_anotaciones.json`, cajas)
await b.close()
console.log(JSON.stringify(resumen.versiones, null, 1))
console.log(JSON.stringify(cajas))
