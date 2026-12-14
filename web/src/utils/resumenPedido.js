// Use the product names saved at purchase time, not the current catalog.
export function tituloPedido(pedido) {
  const nombres = pedido.nombres_productos ?? pedido.detalles?.map(d => d.nombre_producto_compra) ?? []
  const unicos = [...new Set(nombres.filter(n => typeof n === 'string' && n.trim()))]
  if (!unicos.length) return 'Tu compra'
  const otros = unicos.length - 1
  return otros ? `${unicos[0]} y ${otros} producto${otros === 1 ? '' : 's'} más` : unicos[0]
}
