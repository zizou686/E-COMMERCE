// Capturas para el reporte final: prototipo HTML, versión inicial (4174) y versión actual (4173).
// Mismo viewport (1280x800) y deviceScaleFactor 2 en todas.
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const OUT = '/home/hanntcore/Interfaces/reporte/figuras/capturas'
const ENV = fs.readFileSync('/home/hanntcore/Interfaces/ecommerce_api_rest/.env', 'utf8')
const ADMIN_PASS = ENV.match(/^ADMIN_CONTRASENA=(.*)$/m)[1].trim()
const CUENTAS = {
  comprador: ['comprador.demo@ejemplo.com', 'Comp-x6nS33_b4w_M'],
  vendedor: ['vendedor.demo@ejemplo.com', 'Vend-0zODBUdh4fr1'],
  admin: ['admin@ejemplo.com', ADMIN_PASS],
}
const VERS = { inicial: 'http://localhost:4174', actual: 'http://localhost:4173' }
const VP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-MX' }
for (const d of ['proto', 'inicial', 'actual']) fs.mkdirSync(`${OUT}/${d}`, { recursive: true })

const registro = {} // datos medidos (foco, título, etc.)
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const espera = (p) => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(400))
const foco = (p) => p.evaluate(() => {
  const e = document.activeElement
  if (!e || e === document.body) return 'body'
  return `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''} "${(e.getAttribute('aria-label') || e.textContent || e.placeholder || '').trim().slice(0, 40)}"`
})

async function sesion(ver, rol) {
  const ctx = await b.newContext(VP)
  const p = await ctx.newPage()
  await p.goto(VERS[ver] + '/login'); await espera(p)
  const [u, c] = CUENTAS[rol]
  await p.fill('input[type=email]', u); await p.fill('input[type=password]', c)
  await p.click('button[type=submit]')
  await p.waitForURL((url) => !url.pathname.startsWith('/login')); await espera(p)
  return p
}
const shot = (p, ver, nombre, full = false) => p.screenshot({ path: `${OUT}/${ver}/${nombre}.png`, fullPage: full })

// ---------- Prototipo HTML ----------
if (!process.env.VERSIONES) {
  const ctx = await b.newContext(VP)
  const p = await ctx.newPage()
  await p.goto('file:///home/hanntcore/Interfaces/admin-interactivo.html'); await p.waitForTimeout(300)
  await shot(p, 'proto', 'login')
  const ir = async (u, v, n, full = false) => {
    await p.evaluate(([u, v]) => { if (U !== u) enter(u, USR[u]); V = v; draw('h1') }, [u, v])
    await p.waitForTimeout(300); await shot(p, 'proto', n, full)
  }
  await ir('admin', 'Inicio', 'admin_inicio')
  await ir('admin', 'Productos', 'admin_productos')
  await ir('corona', 'vNuevo', 'vendedor_producto_nuevo', true)
  await ir('juan', 'cHome', 'comprador_catalogo')
  await p.evaluate(() => { const x = document.querySelector('[data-a="ca"]:not([disabled])'); x && x.click() })
  await p.waitForTimeout(300)
  await ir('juan', 'cCart', 'comprador_carrito')
  await ir('juan', 'cPay', 'comprador_pago', true)
  await ir('juan', 'cOn1', 'comprador_accesibilidad')
  await ctx.close()
}

for (const ver of (process.env.VERSIONES ?? 'inicial,actual').split(',')) {
  const R = (registro[ver] = {})
  // F1 Login vacío y con error
  {
    const ctx = await b.newContext(VP); const p = await ctx.newPage()
    await p.goto(VERS[ver] + '/login'); await espera(p)
    R.titulo_login = await p.title()
    await shot(p, ver, 'F1_login')
    await p.fill('input[type=email]', CUENTAS.comprador[0]); await p.fill('input[type=password]', 'incorrecta-123')
    await p.click('button[type=submit]'); await p.waitForTimeout(900)
    await shot(p, ver, 'F1_login_error')
    R.aria_login_error = await p.locator('main, body').first().ariaSnapshot()
    await ctx.close()
  }
  // F2 Comprador
  {
    const p = await sesion(ver, 'comprador')
    R.carrito_inicial = await p.evaluate(() => fetch('/api/v1/carrito', { credentials: 'same-origin' }).then((r) => r.json()))
    await p.goto(VERS[ver] + '/tienda'); await espera(p)
    R.titulo_catalogo = await p.title(); R.foco_catalogo = await foco(p)
    await shot(p, ver, 'F2_catalogo')
    await p.fill('input[type=search]', 'café'); await p.press('input[type=search]', 'Enter'); await espera(p)
    R.foco_tras_buscar = await foco(p)
    await shot(p, ver, 'F2_busqueda')
    R.aria_busqueda = await p.locator('main').first().ariaSnapshot()
    await p.goto(VERS[ver] + '/tienda/producto/6'); await espera(p)
    R.titulo_producto = await p.title()
    await shot(p, ver, 'F2_producto')
    const habia = JSON.stringify(R.carrito_inicial).includes('"id_producto":6')
    if (!habia) { await p.getByRole('button', { name: 'Agregar al carrito' }).first().click(); await p.waitForTimeout(900) }
    await p.goto(VERS[ver] + '/tienda/carrito'); await espera(p)
    await shot(p, ver, 'F2_carrito')
    R.aria_carrito = await p.locator('main').first().ariaSnapshot()
    await p.goto(VERS[ver] + '/tienda/pago'); await espera(p)
    R.titulo_pago = await p.title()
    await shot(p, ver, 'F2_pago')
    await shot(p, ver, 'F2_pago_completa', true)
    if (ver === 'actual') {
      for (const [ruta, n] of [['/tienda/accesibilidad', 'C_accesibilidad'], ['/tienda/intereses', 'C_intereses'], ['/tienda/pedidos', 'C_mis_pedidos'], ['/tienda/direcciones', 'C_direcciones']]) {
        await p.goto(VERS[ver] + ruta); await espera(p); await shot(p, ver, n)
      }
      const ped = await p.locator('a[href^="/tienda/pedidos/"]').first().getAttribute('href').catch(() => null)
      if (ped) { await p.goto(VERS[ver] + ped); await espera(p); await shot(p, ver, 'C_seguimiento', true) }
      // Modo alto contraste y letra grande (solo vista previa; no se guarda)
      await p.goto(VERS[ver] + '/tienda'); await espera(p)
      await p.evaluate(() => { const h = document.documentElement; h.dataset.ct = 'hc'; h.dataset.fs = 'l'; h.dataset.bs = 'g' })
      await p.waitForTimeout(300); await shot(p, ver, 'C_catalogo_alto_contraste')
    }
    // Dejar el carrito como estaba
    if (!habia) {
      await p.goto(VERS[ver] + '/tienda/carrito'); await espera(p)
      await p.getByRole('button', { name: /Quitar/ }).first().click(); await p.waitForTimeout(800)
    }
    R.carrito_final = await p.evaluate(() => fetch('/api/v1/carrito', { credentials: 'same-origin' }).then((r) => r.json()))
    await p.context().close()
  }
  // F3 Vendedor
  {
    const p = await sesion(ver, 'vendedor')
    await p.goto(VERS[ver] + '/vendedor/productos'); await espera(p)
    await shot(p, ver, 'F3_mis_productos')
    await p.goto(VERS[ver] + '/vendedor/productos/nuevo'); await espera(p)
    R.titulo_producto_nuevo = await p.title()
    await shot(p, ver, 'F3_producto_nuevo', true)
    await p.getByRole('button', { name: 'Enviar a revisión' }).click(); await p.waitForTimeout(800)
    R.foco_tras_enviar = await foco(p)
    R.aria_invalid = await p.locator('[aria-invalid=true]').count()
    await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200)
    await shot(p, ver, 'F3_errores_arriba')
    await shot(p, ver, 'F3_errores_completa', true)
    if (ver === 'actual') {
      for (const [ruta, n] of [['/vendedor', 'V_panel'], ['/vendedor/inventario', 'V_inventario'], ['/vendedor/pedidos', 'V_pedidos'], ['/vendedor/ventas', 'V_ventas']]) {
        await p.goto(VERS[ver] + ruta); await espera(p); await shot(p, ver, n)
      }
    }
    await p.context().close()
  }
  // Administrador
  {
    const p = await sesion(ver, 'admin')
    for (const [ruta, n] of [['/admin', 'A_inicio'], ['/admin/productos', 'A_productos'], ['/admin/pedidos', 'A_pedidos'], ['/admin/vendedores', 'A_vendedores']]) {
      await p.goto(VERS[ver] + ruta); await espera(p); await shot(p, ver, n)
    }
    await p.context().close()
  }
}
const MED = `${OUT}/../../evidencias/capturas_mediciones.json`
const previo = fs.existsSync(MED) ? JSON.parse(fs.readFileSync(MED, 'utf8')) : {}
fs.writeFileSync(MED, JSON.stringify({ ...previo, ...registro }, null, 2))
await b.close()
console.log('listo')
