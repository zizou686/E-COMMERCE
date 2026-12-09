// Genera MapaConceptual_ComercioElectronico.png y .pdf a partir de mapa.html. Uso: node exportar.mjs
import { chromium } from '/home/hanntcore/Interfaces/reporte/fuente/node_modules/playwright-core/index.mjs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = path.dirname(fileURLToPath(import.meta.url)), SAL = path.resolve(AQUI, '..', 'MapaConceptual_ComercioElectronico')
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const p = await b.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 })
await p.goto(pathToFileURL(path.join(AQUI, 'mapa.html')).href)
await p.waitForFunction(() => document.body.dataset.listo === '1')
const h = await p.evaluate(() => Math.ceil(document.getElementById('lienzo').getBoundingClientRect().height))
await p.setViewportSize({ width: 1500, height: h }); await p.evaluate(() => dibujar())
await p.screenshot({ path: SAL + '.png', fullPage: true })
await p.pdf({ path: SAL + '.pdf', width: '1500px', height: h + 'px', printBackground: true, pageRanges: '1' })
console.log('Listo:', SAL + '.png / .pdf', '·', 1500, '×', h, 'px')
await b.close()
