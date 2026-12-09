import { chromium } from 'playwright-core'
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const p = await (await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 })).newPage()
await p.goto('http://localhost:4173/registro'); await p.waitForLoadState('networkidle')
const c = 'prueba.registro.68@ejemplo.com', k = 'Prueba-Registro-68!x'
await p.fill('#rn', 'Prueba'); await p.fill('#ra', 'Registro'); await p.fill('#re', c); await p.fill('#red', '68'); await p.fill('#rp', k); await p.fill('#rc', k)
await p.click('button[type=submit]'); await p.waitForTimeout(2000)
const u = new URL(p.url())
console.log('url:', u.pathname + u.search, JSON.stringify(await p.evaluate(() => ({ ...document.documentElement.dataset, titulo: document.title }))))
await p.screenshot({ path: '/home/hanntcore/Interfaces/reporte/figuras/capturas/actual/M6_registro_a_bienvenida_68.png' })
await b.close()
