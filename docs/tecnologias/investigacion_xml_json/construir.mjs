// Genera ../Investigacion_XML_JSON_Validacion_y_Namespaces.pdf a partir de reporte.html.
// Inserta el código de ejemplos/ y las salidas reales de los validadores. Uso: node construir.mjs
import { chromium } from '/home/hanntcore/Interfaces/reporte/fuente/node_modules/playwright-core/index.mjs'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const AQUI = path.dirname(fileURLToPath(import.meta.url)), EJ = path.join(AQUI, 'ejemplos')
const SALIDA = path.resolve(AQUI, '..', 'Investigacion_XML_JSON_Validacion_y_Namespaces.pdf')
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\s+$/, '')
const xml = fs.readFileSync(path.join(EJ, 'salida_xml.txt'), 'utf8'), corte = xml.indexOf('### cotizacion_xsd_valida')
const salidas = { dtd: xml.slice(0, corte), xsd: xml.slice(corte), json: fs.readFileSync(path.join(EJ, 'salida_json.txt'), 'utf8'), jsonld: fs.readFileSync(path.join(EJ, 'salida_jsonld.txt'), 'utf8') }
let html = fs.readFileSync(path.join(AQUI, 'reporte.html'), 'utf8')
  .replace(/\{\{incluir:([^}]+)\}\}/g, (_, f) => esc(fs.readFileSync(path.join(EJ, f), 'utf8')))
  .replace(/\{\{salida:([^}]+)\}\}/g, (_, k) => esc(salidas[k]))
const portada = html.replace(/<h1 style="break-before: page">Contenido[\s\S]*<\/body>/, '</body>')
const cuerpo = html.replace(/<section class="portada">[\s\S]*?<\/section>/, '').replace('<h1 style="break-before: page">', '<h1 style="break-before: auto">')
const tmp = fs.mkdtempSync(path.join(AQUI, '.tmp-'))
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const pdf = async (contenido, archivo, pie) => {
  const f = path.join(AQUI, '.render.html'); fs.writeFileSync(f, contenido)
  const p = await b.newPage(); await p.goto(pathToFileURL(f).href); await p.evaluate(() => document.fonts.ready)
  await p.pdf({ path: archivo, format: 'Letter', printBackground: true, preferCSSPageSize: true, displayHeaderFooter: pie, headerTemplate: '<div></div>',
    footerTemplate: `<div style="width:100%;font:8.5pt sans-serif;color:#5A6386;text-align:center"><span class="pageNumber"></span></div>` })
  await p.close(); fs.unlinkSync(f)
}
await pdf(portada, path.join(tmp, 'a.pdf'), false)
// Primera pasada: marcas invisibles en cada h1/h2 para saber en qué página cae cada apartado
let n = 0
const marcado = cuerpo.replace(/<h([12])(?![^>]*Contenido)([^>]*)>(?!Contenido)/g, (m) => m + `<span class="mk">MK${++n}Z</span>`)
await pdf(marcado, path.join(tmp, 'b0.pdf'), true)
const paginas = execFileSync('pdftotext', ['-layout', path.join(tmp, 'b0.pdf'), '-']).toString().split('\f')
const pag = {}; paginas.forEach((t, i) => { for (const m of t.matchAll(/MK(\d+)Z/g)) pag[m[1]] ??= i + 1 })
let k = 0
const conIndice = cuerpo.replace(/(<div class="indice">[\s\S]*?<\/div>)/, (bloque) => bloque.replace(/<li>([^<]+)/g, (_, t) => `<li><div class="ent"><span>${t.trim()}</span><span class="pag">${pag[++k] ?? '?'}</span></div>`))
console.log('apartados:', n, 'entradas del índice:', k)
await pdf(conIndice, path.join(tmp, 'b.pdf'), true)
await b.close()
execFileSync('pdfunite', [path.join(tmp, 'a.pdf'), path.join(tmp, 'b.pdf'), SALIDA])
fs.rmSync(tmp, { recursive: true })
console.log('PDF:', SALIDA, execFileSync('pdfinfo', [SALIDA]).toString().match(/Pages:\s+\d+/)[0])
