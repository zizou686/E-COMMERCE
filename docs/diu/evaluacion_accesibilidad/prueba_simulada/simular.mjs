// Prueba simulada con dos personas. Cada acción se ejecuta de verdad en el navegador
// y se cuenta con operadores KLM (Card, Moran y Newell) para estimar el tiempo humano.
import { chromium } from '/home/hanntcore/Interfaces/reporte/fuente/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
const OUT = process.argv[2]; fs.mkdirSync(OUT, { recursive: true });
const BASE = 'http://localhost:4173';
const PERFILES = {
  P1: { nombre: 'Inexperto', K: 0.50, P: 1.50, M: 2.00, H: 0.40, B: 0.20 },
  P2: { nombre: 'Con experiencia', K: 0.20, P: 1.10, M: 1.35, H: 0.40, B: 0.20 },
};
const b = await chromium.launch({ executablePath: '/usr/bin/chromium' });
const resultados = [];
let n = 0;

async function tarea(pid, id, fn) {
  const per = PERFILES[pid];
  const ctx = await b.newContext({ viewport: { width: 1366, height: 860 }, locale: 'es-MX' });
  const p = await ctx.newPage();
  const ops = { K: 0, P: 0, M: 0, H: 0, B: 0 };
  const obs = [];
  const t0 = Date.now();
  const A = {
    p, obs,
    piensa: (k = 1) => (ops.M += k),
    paso: (t) => process.stderr.write(`[${pid} ${id}] ${t}\n`),
    clic: async (loc) => { process.stderr.write(`[${pid} ${id}] clic ${loc}\n`); ops.H += 0; ops.P++; ops.B++; await loc.click(); await p.waitForTimeout(400); },
    escribe: async (loc, txt, { conClic = true } = {}) => { if (conClic) { ops.P++; ops.B++; await loc.click(); } ops.K += txt.length; await loc.pressSequentially(txt, { delay: per.K * 100 }); },
    tecla: async (k, veces = 1) => { for (let i = 0; i < veces; i++) { ops.K++; await p.keyboard.press(k); await p.waitForTimeout(60); } },
    mano: () => ops.H++,
    foco: () => p.evaluate(() => { const e = document.activeElement; const nom = e?.getAttribute('aria-label') || e?.labels?.[0]?.textContent?.trim() || (e?.tagName === 'BODY' ? '(ninguno: body)' : e?.textContent?.trim().slice(0, 40)) || e?.tagName; return nom + ` <${e?.tagName.toLowerCase()}>`; }),
    captura: async (nombre) => { await p.screenshot({ path: `${OUT}/${pid}_${id}_${String(++n).padStart(2, '0')}_${nombre}.png` }); },
    texto: async (loc) => (await loc.textContent())?.trim(),
  };
  let resultado = 'Completó sin ayuda';
  try { const r = await fn(A); if (r) resultado = r; }
  catch (e) { resultado = 'No completó'; obs.push('ERROR: ' + e.message.split('\n')[0]); await A.captura('error'); }
  const seg = ops.K * per.K + ops.P * per.P + ops.M * per.M + ops.H * per.H + ops.B * per.B;
  resultados.push({ participante: pid, perfil: per.nombre, tarea: id, resultado, ops, tiempo_klm_s: Math.round(seg), ejecucion_ms: Date.now() - t0, observaciones: obs });
  await ctx.close();
}

async function vaciarCarrito(p) {
  await p.goto(BASE + '/tienda/carrito'); await p.waitForTimeout(800);
  while (await p.getByRole('button', { name: /^Quitar/ }).count()) { await p.getByRole('button', { name: /^Quitar/ }).first().click(); await p.waitForTimeout(500); }
  await p.goto(BASE + '/tienda'); await p.waitForTimeout(1200);
}
async function entrar(p, correo, pass) {
  await p.goto(BASE + '/login');
  await p.getByLabel('Correo').fill(correo); await p.getByLabel('Contraseña', { exact: true }).fill(pass);
  await p.getByRole('button', { name: 'Iniciar sesión' }).click(); await p.waitForURL(/tienda|vendedor/); await p.waitForTimeout(1200);
}
const COMP = ['comprador.demo@ejemplo.com', 'Comp-x6nS33_b4w_M'];
const VEND = ['vendedor.demo@ejemplo.com', 'Vend-0zODBUdh4fr1'];

/* ===================== PARTICIPANTE 1: inexperto, usa el ratón ===================== */
await tarea('P1', 'F1', async (a) => {
  const { p, obs } = a;
  await p.goto(BASE + '/login'); await p.waitForTimeout(800); a.piensa(2); await a.captura('login');
  // Pulsa "Iniciar sesión" antes de escribir, creyendo que abre el formulario
  await a.clic(p.getByRole('button', { name: 'Iniciar sesión' })); a.piensa();
  obs.push('Al pulsar sin datos: «' + await a.texto(p.getByRole('alert')) + '»');
  a.mano(); await a.escribe(p.getByLabel('Correo'), COMP[0]);
  await a.escribe(p.getByLabel('Contraseña', { exact: true }), 'comp-x6ns33_b4w_m'); // Bloq Mayús / minúsculas
  a.mano(); await a.clic(p.getByRole('button', { name: 'Iniciar sesión' })); await p.waitForTimeout(600); a.piensa(2);
  obs.push('Contraseña con minúsculas: «' + await a.texto(p.getByRole('alert')) + '»');
  const v = await p.getByLabel('Contraseña', { exact: true }).inputValue();
  obs.push(v ? 'La contraseña escrita se conserva' : 'El campo de contraseña se vació tras el error: «Mostrar contraseña» no sirve para revisar qué se escribió mal');
  await a.captura('error');
  await a.clic(p.getByRole('button', { name: 'Mostrar contraseña' })); a.piensa();
  a.mano(); await a.escribe(p.getByLabel('Contraseña', { exact: true }), COMP[1]); a.piensa();
  a.mano(); await a.clic(p.getByRole('button', { name: 'Iniciar sesión' }));
  await p.waitForURL(/tienda/, { timeout: 5000 }); await p.waitForTimeout(800);
  obs.push('Llegó a ' + new URL(p.url()).pathname + ' — título: «' + await p.title() + '»'); await a.captura('catalogo');
});

await tarea('P1', 'F2', async (a) => {
  const { p, obs } = a;
  await entrar(p, ...COMP); await vaciarCarrito(p); a.piensa(2);
  // Escribe sin acento, letra por letra
  await a.escribe(p.getByRole('searchbox'), 'cafe'); await p.waitForTimeout(900); a.piensa(2);
  obs.push('Buscar «cafe» sin acento: ' + await a.texto(p.getByRole('main').getByRole('status').first()) + '; el foco quedó en ' + await a.foco());
  const etiqueta = await p.getByRole('main').getByText(/DEPORTES/).first().isVisible().catch(() => false);
  if (etiqueta) obs.push('El café aparece con la etiqueta «DEPORTES»: duda si es el producto correcto (P-datos ya conocido)');
  await a.captura('resultados');
  await a.clic(p.getByRole('link', { name: 'Café de olla 500g' })); a.piensa(3); await a.captura('producto');
  await a.clic(p.getByRole('button', { name: 'Agregar al carrito' })); a.piensa();
  const aviso = await p.locator('#t').textContent().catch(() => '');
  obs.push('Al agregar: aviso flotante «' + (aviso || '(ninguno)') + '»; contador del carrito: «' + await a.texto(p.getByRole('link', { name: /Carrito/ })) + '»');
  await a.clic(p.getByRole('link', { name: /Carrito/ })); a.piensa(2); await a.captura('carrito');
  const botones = await p.getByRole('main').getByRole('button').allTextContents(); obs.push('Botones del carrito: ' + botones.map((x) => '«' + x.trim() + '»').join(', '));
  const ir = p.getByRole('main').getByRole('button', { name: /pag|compra|continuar/i }).first();
  await a.clic(ir); await p.waitForTimeout(800); a.piensa(3);
  obs.push('Pantalla final: «' + await a.texto(p.getByRole('heading', { level: 1 })) + '» con botón «' + await a.texto(p.getByRole('button', { name: /Confirmar y pagar/ })) + '»');
  obs.push('Leyó el aviso «Pago simulado…»: no se le piden datos de tarjeta');
  await a.captura('pago');
});

await tarea('P1', 'F3', async (a) => {
  const { p, obs } = a;
  await entrar(p, ...VEND); a.piensa(2);
  await a.clic(p.getByRole('link', { name: 'Productos' })); a.piensa();
  await a.clic(p.getByRole('button', { name: 'Agregar producto' })); a.piensa(3); await a.captura('formulario');
  await a.escribe(p.getByRole('textbox', { name: 'Nombre', exact: true }), 'Mermelada de fresa 250g');
  await a.escribe(p.getByRole('spinbutton', { name: 'Precio', exact: true }), '$85'); a.piensa();
  obs.push('Escribió «$85» en Precio: el campo quedó con «' + await p.getByRole('spinbutton', { name: 'Precio', exact: true }).inputValue() + '» (el campo numérico no acepta el signo $ y no avisa)');
  await a.escribe(p.getByRole('spinbutton', { name: 'Stock', exact: true }), '10');
  a.mano(); await a.clic(p.getByRole('button', { name: 'Enviar a revisión' })); await p.waitForTimeout(500); a.piensa(3);
  obs.push('Primer envío: «' + await a.texto(p.getByRole('alert')) + '»; foco en ' + await a.foco());
  const errs = await p.locator('[aria-invalid="true"]').count(); obs.push('Campos marcados en rojo: ' + errs);
  await a.captura('errores');
  await a.escribe(p.getByRole('textbox', { name: 'Descripción', exact: true }), 'Mermelada casera hecha con fresas de temporada');
  a.piensa(2); // duda: ¿"Hogar"? no hay "Alimentos"
  await a.clic(p.getByRole('button', { name: 'Hogar' }));
  obs.push('No hay categoría de alimentos; eligió «Hogar». Estado del botón: aria-pressed=' + await p.getByRole('button', { name: 'Hogar' }).getAttribute('aria-pressed'));
  obs.push('Dejó vacío «Imágenes (una URL https://…)»: no sabe qué es una URL y no hay botón para subir una foto');
  a.mano(); await a.clic(p.getByRole('button', { name: 'Enviar a revisión' })); await p.waitForTimeout(1500); a.piensa(2);
  obs.push('Tras el segundo envío: ' + new URL(p.url()).pathname + ' · aviso «' + ((await p.locator('#t').textContent()) || '') + '»');
  const fila = p.getByRole('row', { name: /Mermelada de fresa 250g/ }).first();
  obs.push('Fila en la lista: «' + (await fila.textContent().catch(() => 'no aparece')) + '»');
  await a.captura('lista');
});

/* ============ PARTICIPANTE 2: con experiencia, usa sobre todo el teclado ============ */
await tarea('P2', 'F1', async (a) => {
  const { p, obs } = a;
  await p.goto(BASE + '/login'); await p.waitForTimeout(800); a.piensa();
  obs.push('Foco inicial: ' + await a.foco());
  await a.tecla('Tab'); obs.push('Tras 1 Tab: ' + await a.foco());
  await a.escribe(p.getByLabel('Correo'), COMP[0], { conClic: false });
  await a.tecla('Tab'); await a.escribe(p.getByLabel('Contraseña', { exact: true }), 'Comp-x6nS33_b4w_N', { conClic: false }); // error de dedo
  await a.tecla('Enter'); await p.waitForTimeout(600); a.piensa();
  obs.push('Error anunciado en role=alert: «' + await a.texto(p.getByRole('alert')) + '»; foco en ' + await a.foco());
  await a.captura('error');
  await a.escribe(p.getByLabel('Contraseña', { exact: true }), COMP[1]);
  await a.tecla('Enter'); await p.waitForURL(/tienda/, { timeout: 5000 }); await p.waitForTimeout(900);
  obs.push('Llegó a ' + new URL(p.url()).pathname + '; foco en ' + await a.foco());
});

await tarea('P2', 'F2', async (a) => {
  const { p, obs } = a;
  await entrar(p, ...COMP); await vaciarCarrito(p); await p.reload(); await p.waitForTimeout(1200); a.piensa();
  obs.push('Foco al entrar al catálogo: ' + await a.foco());
  // Intenta llegar al buscador con Tab
  let tabs = 0; while (tabs < 15) { await a.tecla('Tab'); tabs++; if ((await a.foco()).startsWith('Buscar productos')) break; }
  const conTab = (await a.foco()).startsWith('Buscar productos');
  obs.push(conTab ? `Llegó al buscador con ${tabs} Tab` : `Tras ${tabs} Tab no llegó al buscador (el foco va hacia adelante desde «Catálogo»)`);
  if (!conTab) { a.piensa(); let st = 0; await p.getByRole('heading', { name: 'Catálogo' }).focus(); while (st < 10) { await a.tecla('Shift+Tab'); st++; if ((await a.foco()).startsWith('Buscar productos')) break; } obs.push(`Con Mayús+Tab desde «Catálogo» llegó al buscador en ${st} pulsaciones`); }
  await a.escribe(p.getByRole('searchbox'), 'café', { conClic: false }); await p.waitForTimeout(900);
  obs.push('Resultado anunciado: «' + await a.texto(p.getByRole('main').getByRole('status').first()) + '»; foco sigue en ' + await a.foco());
  let t2 = 0; while (t2 < 20) { await a.tecla('Tab'); t2++; if ((await a.foco()).startsWith('Café de olla')) break; }
  obs.push(`Del buscador al enlace del producto: ${t2} Tab (pasa por carrito, perfil, filtros y selects)`);
  await a.tecla('Enter'); await p.waitForTimeout(900); obs.push('En el producto, foco en ' + await a.foco());
  let t3 = 0; while (t3 < 12) { await a.tecla('Tab'); t3++; if ((await a.foco()).startsWith('Agregar al carrito')) break; }
  await a.tecla('Enter'); await p.waitForTimeout(500); a.piensa();
  obs.push(`«Agregar al carrito» a ${t3} Tab; aviso: «` + ((await p.locator('#t').textContent()) || '(ninguno)') + '»; foco tras agregar: ' + await a.foco());
  await a.clic(p.getByRole('link', { name: /Carrito/ })); a.piensa();
  const ir = p.getByRole('main').getByRole('button', { name: /pag|compra|continuar/i }).first(); obs.push('Botón para seguir: «' + await a.texto(ir) + '»');
  await ir.focus(); await a.tecla('Enter'); await p.waitForTimeout(800); a.piensa();
  let t4 = 0; while (t4 < 20) { await a.tecla('Tab'); t4++; if ((await a.foco()).startsWith('Confirmar y pagar')) break; }
  obs.push(`En el pago, «Confirmar y pagar» a ${t4} Tab desde el título; los radios de pago se cambian con flechas`);
  await a.captura('pago');
});

await tarea('P2', 'F3', async (a) => {
  const { p, obs } = a;
  await entrar(p, ...VEND); a.piensa();
  await a.clic(p.getByRole('link', { name: 'Productos' }));
  await a.clic(p.getByRole('button', { name: 'Agregar producto' })); a.piensa();
  await a.escribe(p.getByRole('textbox', { name: 'Nombre', exact: true }), 'Audífonos inalámbricos X2');
  await a.tecla('Tab'); await a.escribe(p.getByRole('textbox', { name: 'Descripción', exact: true }), 'Bluetooth 5.3, 30 h de batería', { conClic: false });
  await a.tecla('Enter'); await p.waitForTimeout(300);
  obs.push('Enter en Descripción: ' + (new URL(p.url()).pathname.endsWith('/nuevo') ? 'agrega un salto de línea (es textarea), no envía' : 'envió el formulario'));
  // Se salta la categoría a propósito y envía
  await a.clic(p.getByRole('button', { name: 'Enviar a revisión' })); await p.waitForTimeout(500); a.piensa();
  obs.push('Primer envío: «' + await a.texto(p.getByRole('alert')) + '»; foco en ' + await a.foco());
  await a.captura('errores');
  await a.clic(p.getByRole('button', { name: 'Tecnologia' }));
  obs.push('Categoría «Tecnologia» (sin acento); aria-pressed=' + await p.getByRole('button', { name: 'Tecnologia' }).getAttribute('aria-pressed'));
  await a.escribe(p.getByRole('spinbutton', { name: 'Precio', exact: true }), '899.90'); await a.tecla('Tab'); await a.escribe(p.getByRole('spinbutton', { name: 'Stock', exact: true }), '15', { conClic: false });
  await a.escribe(p.getByRole('spinbutton', { name: 'Edad mínima', exact: true }), '12'); a.piensa();
  await a.escribe(p.getByLabel('Imágenes (una URL https:// por línea)'), 'http://ejemplo.com/a.jpg'); // sin "s"
  await a.clic(p.getByRole('button', { name: 'Enviar a revisión' })); await p.waitForTimeout(500); a.piensa();
  obs.push('Con imagen http://: «' + (await a.texto(p.getByRole('alert'))) + '» / «' + ((await p.locator('#fi-e').textContent().catch(() => '')) || '') + '»');
  await a.escribe(p.getByLabel('Imágenes (una URL https:// por línea)'), ''); await p.getByLabel('Imágenes (una URL https:// por línea)').fill('https://ejemplo.com/a.jpg');
  await a.clic(p.getByRole('button', { name: 'Enviar a revisión' })); await p.waitForTimeout(1500);
  obs.push('Tras corregir: ' + new URL(p.url()).pathname + ' · aviso «' + ((await p.locator('#t').textContent()) || '') + '»');
  obs.push('Fila en la lista: «' + (await p.getByRole('row', { name: /Audífonos inalámbricos X2/ }).first().textContent().catch(() => 'no aparece')) + '»');
  await a.captura('lista');
});

await b.close();
fs.writeFileSync(`${OUT}/resultados.json`, JSON.stringify({ fecha: new Date().toISOString(), perfiles: PERFILES, resultados }, null, 2));
for (const r of resultados) { console.log(`\n== ${r.participante} ${r.tarea} | ${r.resultado} | ~${r.tiempo_klm_s}s | ops ${JSON.stringify(r.ops)}`); r.observaciones.forEach((o) => console.log('  - ' + o)); }
