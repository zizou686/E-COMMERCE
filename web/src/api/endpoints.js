/** Un lugar para cada endpoint del API REST (ver docs/MIGRACION_REST.md del backend). */
import { api, id } from './cliente'

export const sesiones = {
  iniciar: (correo, contrasena, rol) => api.post('/sesiones', { correo, contrasena, ...(rol ? { rol } : {}) }),
  cerrar: () => api.del('/sesiones/actual'),
}

export const usuarios = {
  registrar: (datos) => api.post('/usuarios', datos),
  yo: () => api.get('/usuarios/me'),
  actualizarYo: (datos) => api.patch('/usuarios/me', datos),
  preferencias: (prefs) => api.patch('/usuarios/me/preferencias', prefs),
  intereses: (categorias) => api.put('/usuarios/me/intereses', { categorias }),
  recomendaciones: (limit = 20) => api.get('/usuarios/me/recomendaciones', { limit }),
  notificaciones: (params) => api.get('/usuarios/me/notificaciones', params),
  marcarLeida: (n) => api.patch(`/usuarios/me/notificaciones/${id(n)}`, { leida: true }),
  direcciones: () => api.get('/usuarios/me/direcciones'),
  crearDireccion: (d) => api.post('/usuarios/me/direcciones', d),
  borrarDireccion: (d) => api.del(`/usuarios/me/direcciones/${id(d)}`),
  // Administración
  listar: (params) => api.get('/usuarios', params),
  obtener: (u) => api.get(`/usuarios/${id(u)}`),
  cambiarEstado: (u, estado) => api.patch(`/usuarios/${id(u)}`, { estado }),
}

export const vendedores = {
  listar: (params) => api.get('/vendedores', params),
  obtener: (v) => api.get(`/vendedores/${id(v)}`),
  crear: (datos) => api.post('/vendedores', datos),
  solicitar: (datos) => api.post('/vendedores/solicitudes', datos),
  resolverSolicitud: (v, estado) => api.patch(`/vendedores/${id(v)}/solicitud`, { estado }),
  cambiarEstado: (v, estado) => api.patch(`/vendedores/${id(v)}`, { estado }),
  estadisticas: (v) => api.get(`/vendedores/${id(v)}/estadisticas`),
}

export const categorias = {
  listar: () => api.get('/categorias'),
}

export const productos = {
  listar: (params) => api.get('/productos', params),
  obtener: (p) => api.get(`/productos/${id(p)}`),
  crear: (datos) => api.post('/productos', datos),
  editar: (p, datos) => api.patch(`/productos/${id(p)}`, datos),
  cambiarEstado: (p, estado, motivo_rechazo) =>
    api.patch(`/productos/${id(p)}`, motivo_rechazo ? { estado, motivo_rechazo } : { estado }),
}

export const carrito = {
  ver: () => api.get('/carrito'),
  agregar: (id_producto, cantidad) => api.post('/carrito/items', { id_producto, cantidad }),
  cambiarCantidad: (p, cantidad) => api.put(`/carrito/items/${id(p)}`, { cantidad }),
  quitar: (p) => api.del(`/carrito/items/${id(p)}`),
  vaciar: () => api.del('/carrito'),
}

export const compras = {
  crear: (id_direccion) => api.post('/compras', { id_direccion }),
  pagar: (c, metodo_pago) => api.post(`/compras/${id(c)}/pagos`, { metodo_pago }),
  listar: () => api.get('/compras'),
}

export const pedidos = {
  listar: (params) => api.get('/pedidos', params),
  obtener: (p) => api.get(`/pedidos/${id(p)}`),
  historial: (p) => api.get(`/pedidos/${id(p)}/historial`),
  cambiarEstado: (p, estado) => api.patch(`/pedidos/${id(p)}`, { estado }),
  crearEnvio: (p) => api.post(`/pedidos/${id(p)}/envio`),
  envio: (p) => api.get(`/pedidos/${id(p)}/envio`),
}

export const incidencias = {
  listar: (params) => api.get('/incidencias', params),
  resolver: (i, datos) => api.patch(`/incidencias/${id(i)}`, { estado: 'RESUELTA', ...datos }),
}

export const reportes = {
  resumen: () => api.get('/reportes/resumen'),
}
