// Only products that are currently active should count toward the low-stock alert.
export const stockBajoActivo = p => p.estado === 'ACTIVO' && p.stock <= p.stock_minimo
export async function listarInventarioCompleto(productos, idVendedor, filtros = {}) {
  const filas = []
  const vistos = new Set()
  for (let offset = 0; ; offset += 200) {
    const pagina = await productos.listar({ ...filtros, id_vendedor: idVendedor, limit: 200, offset })
    for (const p of pagina) if (!vistos.has(p.id_producto)) { vistos.add(p.id_producto); filas.push(p) }
    if (pagina.length < 200) return filas
    // Prevent an endless loop if a server unexpectedly ignores offset.
    if (filas.length < offset + pagina.length) return filas
  }
}
