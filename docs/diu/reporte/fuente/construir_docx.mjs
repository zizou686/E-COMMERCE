// Generates ../ProyectoFinal_DIU_ECOMERCE.docx (editable Word) from reporte.html.
// Reads the HTML in Chromium (Playwright), extracts the content as blocks and builds the document with docx.
// The general index and the figure and table indexes are Word fields: they update when the file opens
// (or with right-click → Update field).  Usage: node construir_docx.mjs
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const D = require('docx')
const {
  Document, Packer, Paragraph, TextRun, ExternalHyperlink, ImageRun, Table, TableRow, TableCell, WidthType,
  ShadingType, BorderStyle, AlignmentType, HeadingLevel, TableOfContents, StyleLevel, Footer, PageNumber,
  LevelFormat, PageBreak, VerticalAlign,
} = D

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const SALIDA = path.resolve(AQUI, '..', 'ProyectoFinal_DIU_ECOMERCE.docx')
const TMP = fs.mkdtempSync(path.join(AQUI, '.tmpdocx-'))

// Letter page, 2.5 cm margins
const MARGEN = 1417, ANCHO = 12240 - 2 * MARGEN // 9406 DXA of text width
const PX_MAX_W = Math.floor(ANCHO / 1440 * 96), PX_MAX_H = Math.floor(18 / 2.54 * 96)
const SERIF = 'Times New Roman', SANS = 'Arial', MONO = 'Consolas'
const PRI = '3F37C9', BORDE = 'C9CCDD'

// ---------------------------------------------------------------- 1) Extract the content from the HTML
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' })
const page = await b.newPage({ deviceScaleFactor: 2, viewport: { width: 816, height: 1056 } })
await page.goto(pathToFileURL(path.join(AQUI, 'reporte.html')).href)
await page.evaluate(() => document.fonts.ready)
// The navigation map is HTML: it goes into Word as an image
const mapa = await page.$('#fig-mapa .mapa')
const mapaPng = path.join(TMP, 'mapa.png')
await mapa.screenshot({ path: mapaPng })
const mapaBox = await mapa.boundingBox()

const datos = await page.evaluate(() => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)]
  const figs = {}, tabs = {}
  $$('.cuerpo figure').forEach((f, i) => { figs[f.id] = i + 1 })
  $$('.cuerpo p.tcap[data-tab]').forEach((p, i) => { tabs[p.id] = i + 1 })
  $$('a.ref[data-fig]').forEach((a) => { const n = figs[a.dataset.fig]; a.textContent = a.hasAttribute('data-solo-num') ? String(n) : `Figura ${n}` })
  $$('a.ref[data-tab-ref]').forEach((a) => { a.textContent = `Tabla ${tabs[a.dataset.tabRef]}` })

  // Inline runs with their formatting
  const runs = (nodo, f = {}, out = []) => {
    for (const n of nodo.childNodes) {
      if (n.nodeType === 3) { const t = n.textContent.replace(/\s+/g, ' '); if (t) out.push({ t, ...f }); continue }
      if (n.nodeType !== 1) continue
      const tag = n.tagName, c = n.classList, g = { ...f }
      if (tag === 'BR') { out.push({ br: true }); continue }
      if (tag === 'B' || tag === 'STRONG') g.b = true
      if (tag === 'I' || tag === 'EM') g.i = true
      if (tag === 'CODE') g.code = true
      if (tag === 'A' && /^https?:/.test(n.getAttribute('href') || '')) g.link = n.getAttribute('href')
      if (c.contains('pendiente')) { g.hl = true; g.b = true }
      if (c.contains('ok')) { g.b = true; g.color = '14532D' }
      if (c.contains('no')) { g.b = true; g.color = '8B1A2E' }
      if (c.contains('parcial')) { g.b = true; g.color = '7A4B00' }
      if (c.contains('tit')) g.b = true
      runs(n, g, out)
    }
    return out
  }
  const limpiar = (rs) => {
    while (rs.length && rs[0].t !== undefined && !rs[0].t.trim()) rs.shift()
    if (rs[0]?.t) rs[0].t = rs[0].t.replace(/^\s+/, '')
    const u = rs[rs.length - 1]; if (u?.t) u.t = u.t.replace(/\s+$/, '')
    return rs
  }
  const R = (n) => limpiar(runs(n))

  const bloques = (cont, out = []) => {
    for (const e of cont.children) {
      const tag = e.tagName, c = e.classList
      if (tag === 'NAV') continue
      if (tag === 'SECTION' && e.querySelector('nav.indice')) continue
      if (/^H[1-3]$/.test(tag)) { out.push({ k: 'h', nivel: +tag[1], runs: R(e) }); continue }
      if (tag === 'P') {
        if (c.contains('tcap')) out.push({ k: 'tcap', num: tabs[e.id], texto: `Tabla ${tabs[e.id]}. ` + e.textContent.trim().replace(/\s+/g, ' ') })
        else out.push({ k: 'p', runs: R(e), chico: /font-size/.test(e.getAttribute('style') || '') })
        continue
      }
      if (tag === 'UL' || tag === 'OL') { out.push({ k: 'lista', ord: tag === 'OL', items: [...e.children].map(R) }); continue }
      if (tag === 'TABLE') {
        const filas = [...e.rows]
        const anchos = [...filas[0].cells].map((td) => td.getBoundingClientRect().width)
        out.push({
          k: 'tabla', anchos,
          filas: filas.map((tr) => ({
            enc: tr.parentElement.tagName === 'THEAD',
            celdas: [...tr.cells].map((td) => ({
              centro: td.classList.contains('c'),
              bloques: td.querySelector('ul,ol,p') ? bloques(td) : [{ k: 'p', runs: R(td) }],
            })),
          })),
        })
        continue
      }
      if (tag === 'FIGURE') {
        const img = e.querySelector('img'), cap = e.querySelector('figcaption').cloneNode(true)
        const tit = cap.querySelector('.tit')?.textContent.trim().replace(/\.$/, '') ?? ''
        cap.querySelector('.tit')?.remove()
        out.push({
          k: 'fig', num: figs[e.id], tit, desc: R(cap),
          src: img ? decodeURIComponent(new URL(img.src).pathname) : null,
          w: img?.naturalWidth, h: img?.naturalHeight,
        })
        continue
      }
      if (tag === 'DL') {
        const items = []
        for (const x of e.children) x.tagName === 'DT' ? items.push({ dt: R(x), dd: [] }) : items[items.length - 1].dd.push(R(x))
        out.push({ k: 'dl', items }); continue
      }
      if (c.contains('nota')) { out.push({ k: 'nota', runs: R(e) }); continue }
      if (c.contains('refs')) { out.push({ k: 'refs', items: [...e.children].map(R) }); continue }
      bloques(e, out)
    }
    return out
  }
  return { bloques: bloques(document.querySelector('.cuerpo')) }
})
await b.close()

// ---------------------------------------------------------------- 2) Build the Word file
const tr = (r, base = {}) => {
  if (r.br) return new TextRun({ break: 1 })
  const o = {
    text: r.t, bold: r.b || base.bold, italics: r.i || base.italics, size: base.size,
    font: r.code ? MONO : base.font, color: r.color || (r.link ? PRI : base.color),
    highlight: r.hl ? 'yellow' : undefined, underline: r.link ? {} : undefined,
  }
  if (r.code) o.size = (base.size ?? 24) - 4
  const run = new TextRun(o)
  return r.link ? new ExternalHyperlink({ link: r.link, children: [run] }) : run
}
const trs = (rs, base) => rs.map((r) => tr(r, base))

let listas = 0
const bordeCelda = { style: BorderStyle.SINGLE, size: 4, color: BORDE }
const parrafos = (bs, ctx = {}) => bs.flatMap((x) => bloque(x, ctx))

function bloque(x, ctx) {
  const enTabla = ctx.tabla
  const base = enTabla ? { font: SANS, size: 17, bold: ctx.enc } : {}
  switch (x.k) {
    case 'h': return [new Paragraph({ heading: [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3][x.nivel - 1], children: trs(x.runs) })]
    case 'p': return [new Paragraph({
      style: enTabla ? 'TablaTexto' : x.chico ? 'NotaPie' : undefined,
      alignment: enTabla ? (ctx.centro ? AlignmentType.CENTER : AlignmentType.LEFT) : undefined,
      children: trs(x.runs, base),
    })]
    case 'lista': {
      const inst = ++listas
      return x.items.map((rs) => new Paragraph({
        style: enTabla ? 'TablaTexto' : undefined,
        numbering: { reference: x.ord ? 'numeros' : 'vinetas', level: 0, instance: inst },
        children: trs(rs, base),
      }))
    }
    case 'tcap': return [new Paragraph({ style: 'TituloTabla', children: [new TextRun(x.texto)] })]
    case 'tabla': {
      const tot = x.anchos.reduce((a, c) => a + c, 0)
      const cols = x.anchos.map((w) => Math.round(w / tot * ANCHO)); cols[cols.length - 1] += ANCHO - cols.reduce((a, c) => a + c, 0)
      return [new Table({
        width: { size: ANCHO, type: WidthType.DXA }, columnWidths: cols,
        rows: x.filas.map((f) => new TableRow({
          tableHeader: f.enc, cantSplit: true,
          children: f.celdas.map((c, i) => new TableCell({
            width: { size: cols[i], type: WidthType.DXA },
            shading: f.enc ? { type: ShadingType.CLEAR, fill: 'E6E8F5', color: 'auto' } : undefined,
            margins: { top: 50, bottom: 50, left: 90, right: 90 },
            borders: { top: bordeCelda, bottom: bordeCelda, left: bordeCelda, right: bordeCelda },
            verticalAlign: VerticalAlign.TOP,
            children: parrafos(c.bloques, { tabla: true, centro: c.centro, enc: f.enc }),
          })),
        })),
      }), new Paragraph({ style: 'Espacio', children: [] })]
    }
    case 'fig': {
      const src = x.src ?? mapaPng
      let w = x.src ? x.w : mapaBox.width * 2, h = x.src ? x.h : mapaBox.height * 2
      const k = Math.min(PX_MAX_W / w, PX_MAX_H / h); w = Math.round(w * k); h = Math.round(h * k)
      return [
        new Paragraph({ style: 'TituloFigura', children: [new TextRun(`Figura ${x.num}. ${x.tit}`)] }),
        new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { after: 60 }, children: [new ImageRun({ type: 'png', data: fs.readFileSync(src), transformation: { width: w, height: h }, altText: { title: x.tit, description: x.tit, name: `figura${x.num}` } })] }),
        new Paragraph({ style: 'PieFigura', children: [new TextRun({ text: 'Nota. ', italics: true }), ...trs(x.desc, { size: 19 })] }),
      ]
    }
    case 'dl': return x.items.flatMap((it) => [
      new Paragraph({ style: 'MejoraTitulo', children: trs(it.dt) }),
      ...it.dd.map((rs) => new Paragraph({ style: 'MejoraTexto', children: trs(rs) })),
    ])
    case 'nota': return [new Paragraph({ style: 'Recuadro', children: trs(x.runs, { size: 20 }) })]
    case 'refs': return x.items.map((rs) => new Paragraph({ style: 'Referencia', children: trs(rs) }))
  }
  throw new Error('Bloque desconocido: ' + x.k)
}

// ---- Cover (its own section, without page number)
const P = (text, o = {}) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: o.after ?? 60, before: o.before ?? 0 }, children: [new TextRun({ text, font: SANS, size: o.size ?? 24, bold: o.bold, color: o.color, highlight: o.hl ? 'yellow' : undefined, allCaps: o.caps })] })
const portada = [
  P('Universidad Veracruzana', { size: 32, bold: true }),
  P('Campus Ixtaczoquitlán', { size: 25 }),
  P('[PENDIENTE: nombre de la Facultad]', { size: 25, hl: true, bold: true }),
  P('Experiencia educativa: Diseño de Interfaces de Usuario', { size: 24, color: '4C5070', before: 400 }),
  P('E-COMERCE: tienda en línea adaptativa', { size: 48, bold: true, color: PRI, before: 2600, after: 120 }),
  P('Reporte técnico final del proyecto', { size: 26, after: 0 }),
  P('Integrantes', { size: 20, bold: true, color: '4C5070', caps: true, before: 2600 }),
  ...['Samuel Maciel Villa', 'Julián Kristof Márquez Morales', 'Arturo Carrera Huerta', 'Ángel Jesús Moreno Corona'].map((n) => P(n, { after: 20 })),
  P('Grupo', { size: 20, bold: true, color: '4C5070', caps: true, before: 240 }),
  P('[PENDIENTE: grupo]', { hl: true, bold: true }),
  P('Docente', { size: 20, bold: true, color: '4C5070', caps: true, before: 240 }),
  P('Jorge Ernesto González Díaz'),
  P('Fecha de entrega', { size: 20, bold: true, color: '4C5070', caps: true, before: 240 }),
  P('[PENDIENTE: fecha de entrega]', { hl: true, bold: true }),
]

// ---- Indexes (Word fields)
const indices = [
  new Paragraph({ style: 'TituloIndice', children: [new TextRun('Índice general')] }),
  new TableOfContents('Índice general', { hyperlink: true, headingStyleRange: '1-2' }),
  new Paragraph({ style: 'TituloIndice', pageBreakBefore: true, children: [new TextRun('Índice de figuras')] }),
  new TableOfContents('Índice de figuras', { hyperlink: true, stylesWithLevels: [new StyleLevel('TituloFigura', 1)] }),
  new Paragraph({ style: 'TituloIndice', spacing: { before: 400 }, children: [new TextRun('Índice de tablas')] }),
  new TableOfContents('Índice de tablas', { hyperlink: true, stylesWithLevels: [new StyleLevel('TituloTabla', 1)] }),
]

const cuerpo = parrafos(datos.bloques)

const pStyle = (id, name, run, paragraph) => ({ id, name, basedOn: 'Normal', next: 'Normal', quickFormat: true, run, paragraph })
const doc = new Document({
  creator: 'Equipo del proyecto E-COMERCE',
  title: 'E-COMERCE: tienda en línea adaptativa — Reporte técnico final',
  language: 'es-MX',
  features: { updateFields: true },
  styles: {
    default: {
      document: { run: { font: SERIF, size: 24, language: { value: 'es-MX' } }, paragraph: { spacing: { line: 300, after: 120 }, alignment: AlignmentType.JUSTIFIED } },
      heading1: { run: { font: SANS, size: 32, bold: true, color: PRI }, paragraph: { spacing: { before: 0, after: 240 }, keepNext: true, keepLines: true, pageBreakBefore: true, alignment: AlignmentType.LEFT } },
      heading2: { run: { font: SANS, size: 26, bold: true, color: '1F2340' }, paragraph: { spacing: { before: 300, after: 120 }, keepNext: true, keepLines: true, alignment: AlignmentType.LEFT } },
      heading3: { run: { font: SANS, size: 23, bold: true, color: '1F2340' }, paragraph: { spacing: { before: 220, after: 80 }, keepNext: true, keepLines: true, alignment: AlignmentType.LEFT } },
    },
    paragraphStyles: [
      pStyle('TituloIndice', 'Título de índice', { font: SANS, size: 32, bold: true, color: PRI }, { spacing: { before: 0, after: 240 }, keepNext: true, alignment: AlignmentType.LEFT }),
      pStyle('TituloFigura', 'TituloFigura', { font: SANS, size: 19, bold: true }, { spacing: { before: 240, after: 60, line: 240 }, keepNext: true, keepLines: true, alignment: AlignmentType.LEFT }),
      pStyle('TituloTabla', 'TituloTabla', { font: SANS, size: 19, bold: true }, { spacing: { before: 200, after: 60, line: 240 }, keepNext: true, keepLines: true, alignment: AlignmentType.LEFT }),
      pStyle('PieFigura', 'Pie de figura', { font: SANS, size: 19 }, { spacing: { after: 200, line: 250 }, alignment: AlignmentType.LEFT }),
      pStyle('TablaTexto', 'Texto de tabla', { font: SANS, size: 17 }, { spacing: { after: 0, line: 228 }, alignment: AlignmentType.LEFT }),
      pStyle('Espacio', 'Espacio tras tabla', { size: 8 }, { spacing: { after: 60, line: 240 } }),
      pStyle('NotaPie', 'Nota pequeña', { size: 19 }, { spacing: { after: 120, line: 250 } }),
      pStyle('MejoraTitulo', 'Mejora: elemento', { font: SANS, size: 20, bold: true, color: PRI }, { spacing: { before: 120, after: 20 }, keepNext: true, indent: { left: 284 }, border: { left: { style: BorderStyle.SINGLE, size: 18, color: PRI, space: 8 } }, alignment: AlignmentType.LEFT }),
      pStyle('MejoraTexto', 'Mejora: texto', {}, { spacing: { after: 40 }, indent: { left: 284 }, border: { left: { style: BorderStyle.SINGLE, size: 18, color: PRI, space: 8 } } }),
      pStyle('Recuadro', 'Recuadro de nota', { font: SANS, size: 20 }, { spacing: { before: 120, after: 200, line: 260 }, shading: { type: ShadingType.CLEAR, fill: 'F3F4FA', color: 'auto' }, border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'DDE0EE', space: 4 }, bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DDE0EE', space: 4 }, left: { style: BorderStyle.SINGLE, size: 4, color: 'DDE0EE', space: 4 }, right: { style: BorderStyle.SINGLE, size: 4, color: 'DDE0EE', space: 4 } }, alignment: AlignmentType.LEFT }),
      pStyle('Referencia', 'Referencia APA', {}, { spacing: { after: 160 }, indent: { left: 720, hanging: 720 }, alignment: AlignmentType.LEFT }),
    ],
  },
  numbering: {
    config: [
      { reference: 'vinetas', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 260 } } } }] },
      { reference: 'numeros', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 300 } } } }] },
    ],
  },
  sections: [
    { properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: MARGEN, bottom: MARGEN, left: MARGEN, right: MARGEN } } }, children: portada },
    {
      properties: { type: D.SectionType.NEXT_PAGE, page: { size: { width: 12240, height: 15840 }, margin: { top: MARGEN, bottom: MARGEN, left: MARGEN, right: MARGEN }, pageNumbers: { start: 1 } } },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], font: SANS, size: 18, color: '4C5070' })] })] }) },
      children: [...indices, ...cuerpo],
    },
  ],
})
fs.writeFileSync(SALIDA, await Packer.toBuffer(doc))
fs.rmSync(TMP, { recursive: true, force: true })
console.log('DOCX:', SALIDA, '·', datos.bloques.length, 'bloques')
