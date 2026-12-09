// M6: adaptación automática por edad. Antes (4174, sin el cambio) vs. después (4173).
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8')

const CAP = '/home/hanntcore/Interfaces/reporte/figuras/capturas'
const EV = '/home/hanntcore/Interfaces/reporte/evidencias'
const VERS = { inicial: 'http://localhost:4174', actual: 'http://localhost:4173' }
const VP = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: 'es-MX', bypassCSP: true }
const PRUEBA = { correo: 'prueba.adulto.mayor@ejemplo.com', contrasena: 'Prueba-Adulto-68!x', edad: '68' }
const DEMO = ['comprador.demo@ejemplo.com', 'Comp-x6nS33_b4w_M']
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const espera = (p) => p.waitForLoadState('networkidle').then(() => p.waitForTimeout(500))
const modo = (p) => p.evaluate(() => ({ ...document.documentElement.dataset }))
const axe = async (p) => {
  await p.addScriptTag({ content: AXE })
  const r = await p.evaluate((t) => window.axe.run(document, { runOnly: { type: 'tag', values: t } }), TAGS)
  return r.violations.map((v) => `${v.id} (${v.impact}, ${v.nodes.length})`)
}
async function entrar(ver, [u, c]) {
  const ctx = await b.newContext(VP); const p = await ctx.newPage()
  await p.goto(VERS[ver] + '/login'); await espera(p)
  await p.fill('input[type=email]', u); await p.fill('input[type=password]', c)
  await p.click('button[type=submit]'); await p.waitForURL((x) => !x.pathname.startsWith('/login')); await espera(p)
  return p
}
const R = { fecha: new Date().toISOString(), cuenta_prueba: PRUEBA.correo, edad: 68 }

// 1) Registro real del comprador de 68 años (en la versión nueva; el formulario es igual en ambas).
{
  const ctx = await b.newContext(VP); const p = await ctx.newPage()
  await p.goto(VERS.actual + '/registro'); await espera(p)
  await p.fill('#rn', 'Prueba'); await p.fill('#ra', 'Adulto Mayor'); await p.fill('#re', PRUEBA.correo)
  await p.fill('#red', PRUEBA.edad); await p.fill('#rp', PRUEBA.contrasena); await p.fill('#rc', PRUEBA.contrasena)
  await p.click('button[type=submit]'); await p.waitForTimeout(1500)
  R.registro_url = new URL(p.url()).pathname
  R.registro_error = await p.locator('[role=alert]:not(:empty)').first().textContent().catch(() => null)
  await ctx.close()
}
// 2) Misma cuenta, misma pantalla, en las dos versiones.
for (const ver of ['inicial', 'actual']) {
  const p = await entrar(ver, [PRUEBA.correo, PRUEBA.contrasena])
  const r = (R[ver] = {})
  await p.goto(VERS[ver] + '/tienda/accesibilidad?bienvenida=1'); await espera(p)
  r.bienvenida_modo = await modo(p)
  r.bienvenida_texto_perfil = await p.locator('small.mu').first().textContent()
  await p.screenshot({ path: `${CAP}/${ver}/M6_bienvenida_68.png` })
  await p.goto(VERS[ver] + '/tienda'); await espera(p)
  r.catalogo_modo = await modo(p)
  await p.screenshot({ path: `${CAP}/${ver}/M6_catalogo_68.png` })
  r.axe_catalogo = await axe(p)
  if (ver === 'actual') {
    // Vista previa al escribir la edad (no se guarda nada).
    await p.goto(VERS[ver] + '/tienda/accesibilidad'); await espera(p)
    r.axe_accesibilidad = await axe(p)
    const edad = p.locator('#ea')
    const prueba = async (v) => { await edad.fill(v); await p.waitForTimeout(250); return { edad: v, ...(await modo(p)), perfil: await p.locator('small.mu').first().textContent() } }
    r.vista_previa = [await prueba('8'), await prueba('15'), await prueba('35'), await prueba('68')]
    await p.screenshot({ path: `${CAP}/${ver}/M6_accesibilidad_68.png` })
    // Si el comprador cambia la letra a mano, el perfil ya no la mueve.
    await p.getByRole('button', { name: 'Mediano (normal)' }).click(); await p.waitForTimeout(200)
    r.manual_respetado = await prueba('70')
  }
  await p.context().close()
}
// 3) Regresión: el comprador demo (28 años) sigue igual en las dos versiones.
for (const ver of ['inicial', 'actual']) {
  const p = await entrar(ver, DEMO)
  await p.goto(VERS[ver] + '/tienda'); await espera(p)
  R[ver].demo_28_modo = await modo(p)
  await p.context().close()
}
fs.writeFileSync(`${EV}/m6_adaptacion_edad_2026-12-02.json`, JSON.stringify(R, null, 1))
await b.close()
console.log(JSON.stringify(R, null, 1))
