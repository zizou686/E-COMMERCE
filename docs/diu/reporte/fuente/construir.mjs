// Generates ../ProyectoFinal_DIU_ECOMERCE.pdf from reporte.html with Chromium.
// - Numbers figures and tables, fills the cross-references and builds the tables of contents.
// - Computes the page numbers of the contents with a first render (invisible markers + pdftotext).
// - The cover is rendered without a page number and joined in front of the body (pdfunite).
// Usage: node construir.mjs
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.resolve(AQUI, '..', 'ProyectoFinal_DIU_ECOMERCE.pdf')
const TMP = fs.mkdtempSync(path.join(AQUI, '.tmp-'))
const PDF = {
  format: 'Letter', printBackground: true, preferCSSPageSize: false,
  margin: { top: '2.5cm', bottom: '2.5cm', left: '2.5cm', right: '2.5cm' },
}
const PIE = `<div style="width:100%;font:9pt 'Noto Sans',sans-serif;color:#4C5070;text-align:center"><span class="pageNumber"></span></div>`

const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const page = await b.newPage()
await page.goto(pathToFileURL(path.join(AQUI, 'reporte.html')).href)
await page.evaluate(() => document.fonts.ready)
await page.waitForFunction(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0), null, { timeout: 30000 })
  .catch(async () => { throw new Error('Imagen faltante: ' + (await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src).join(', ')))) })
await page.emulateMedia({ media: 'print' })

// 1) Numbering, cross-references, contents and markers
const resumen = await page.evaluate(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const figs = {}, tabs = {}
  $$('.cuerpo figure').forEach((f, i) => {
    const n = i + 1; figs[f.id] = n
    const cap = f.querySelector('figcaption')
    cap.insertAdjacentHTML('afterbegin', `<span class="mk">MKF${n}Z</span><span class="num">Figura ${n}.</span> `)
  })
  $$('.cuerpo p.tcap[data-tab]').forEach((p, i) => {
    const n = i + 1; tabs[p.id] = n
    p.insertAdjacentHTML('afterbegin', `<span class="mk">MKT${n}Z</span>Tabla ${n}. `)
  })
  const faltan = []
  $$('a.ref[data-fig]').forEach((a) => {
    const n = figs[a.dataset.fig]; if (!n) faltan.push(a.dataset.fig)
    a.textContent = a.hasAttribute('data-solo-num') ? String(n) : `Figura ${n}`; a.href = '#' + a.dataset.fig
  })
  $$('a.ref[data-tab-ref]').forEach((a) => {
    const n = tabs[a.dataset.tabRef]; if (!n) faltan.push(a.dataset.tabRef)
    a.textContent = `Tabla ${n}`; a.href = '#' + a.dataset.tabRef
  })
  // General contents: h1 and h2 of the body, except the contents pages themselves
  const toc = document.getElementById('toc'), ol = document.createElement('ol')
  let k = 0
  $$('.cuerpo h1, .cuerpo h2').forEach((h) => {
    if (h.closest('section')?.querySelector('nav.indice')) return
    k++; h.insertAdjacentHTML('afterbegin', `<span class="mk">MKH${k}Z</span>`)
    const texto = h.textContent.replace(/MKH\d+Z/, '')
    ol.insertAdjacentHTML('beforeend', `<li class="${h.tagName === 'H1' ? 'n1' : 'n2'}"><a class="t" href="#${h.id}">${texto}</a><span class="relleno"></span><span class="pg" data-k="H${k}">00</span></li>`)
  })
  toc.append(ol)
  const lista = (navId, items, pref) => {
    const o = document.createElement('ol')
    items.forEach(([n, t]) => o.insertAdjacentHTML('beforeend', `<li class="n2" style="padding-left:0"><span class="t"><b>${pref} ${n}.</b> ${t}</span><span class="relleno"></span><span class="pg" data-k="${pref[0]}${n}">00</span></li>`))
    document.getElementById(navId).append(o)
  }
  lista('lof', $$('.cuerpo figure').map((f, i) => [i + 1, f.querySelector('.tit')?.textContent.replace(/\.$/, '') ?? '']), 'Figura')
  lista('lot', $$('.cuerpo p.tcap[data-tab]').map((p, i) => [i + 1, p.textContent.replace(/^MKT\d+ZTabla \d+\. /, '')]), 'Tabla')
  return { figuras: Object.keys(figs).length, tablas: Object.keys(tabs).length, encabezados: k, faltan }
})
if (resumen.faltan.length) throw new Error('Referencias sin destino: ' + resumen.faltan.join(', '))
console.log('Numeración:', resumen)

// 2) Body render -> pages of each marker; repeat until stable
const cuerpoPdf = path.join(TMP, 'cuerpo.pdf')
await page.evaluate(() => document.body.classList.add('sin-portada'))
const paginas = async () => {
  await page.pdf({ ...PDF, path: cuerpoPdf, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: PIE })
  const texto = execFileSync('pdftotext', ['-layout', cuerpoPdf, '-'], { maxBuffer: 64 << 20 }).toString()
  const m = {}
  texto.split('\f').forEach((pg, i) => { for (const x of pg.matchAll(/MK([HFT]\d+)Z/g)) m[x[1]] ??= i + 1 })
  return m
}
let mapa = await paginas()
for (let vuelta = 0; vuelta < 3; vuelta++) {
  await page.evaluate((m) => document.querySelectorAll('.pg[data-k]').forEach((s) => { s.textContent = m[s.dataset.k] ?? '?' }), mapa)
  const nuevo = await paginas()
  const igual = JSON.stringify(nuevo) === JSON.stringify(mapa)
  mapa = nuevo
  if (igual) break
}
const sinPagina = await page.evaluate(() => [...document.querySelectorAll('.pg')].filter((s) => s.textContent === '?').map((s) => s.dataset.k))
if (sinPagina.length) throw new Error('Sin página en el índice: ' + sinPagina.join(', '))

// Final body render without the markers (they only served to count pages); the number of pages must not change
const nPag = (f) => Number(execFileSync('pdfinfo', [f]).toString().match(/Pages:\s+(\d+)/)[1])
const conMarcas = nPag(cuerpoPdf)
await page.evaluate(() => document.querySelectorAll('.mk').forEach((e) => e.remove()))
await page.pdf({ ...PDF, path: cuerpoPdf, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: PIE })
if (nPag(cuerpoPdf) !== conMarcas) throw new Error('Al quitar los marcadores cambió el número de páginas')

// 3) Cover without number, and join
const portadaPdf = path.join(TMP, 'portada.pdf')
await page.evaluate(() => { document.body.classList.remove('sin-portada'); document.body.classList.add('solo-portada') })
await page.pdf({ ...PDF, path: portadaPdf, displayHeaderFooter: false })
await b.close()
execFileSync('pdfunite', [portadaPdf, cuerpoPdf, SALIDA])
fs.rmSync(TMP, { recursive: true, force: true })
const info = execFileSync('pdfinfo', [SALIDA]).toString()
console.log('PDF:', SALIDA, '·', info.match(/Pages:\s+(\d+)/)[1], 'páginas')
