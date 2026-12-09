# E-COMERCE: interfaz web (React + Vite)

Interfaz gráfica del e-commerce adaptativo. Consume el API REST de `../api` (FastAPI),
que a su vez usa la base de datos PostgreSQL `ecomerce`.

```
Navegador ──► Vite / servidor web (localhost:5173) ──/api──► FastAPI (127.0.0.1:8000) ──► PostgreSQL
              React (esta carpeta)                          api                          ecomerce
```

## Cómo arrancar (2 terminales)

```bash
# Terminal 1: API
cd api
source venv/bin/activate          # o: python -m venv venv && pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000

# Terminal 2: interfaz
cd web
npm install                        # solo la primera vez
npm run dev                        # abre http://localhost:5173
```

El API lee su configuración de `api/.env` (ver `.env.example`).
Las cuentas de prueba están en `../CUENTAS_DEMO.txt`.

## Pantallas por rol

| Rol | Pantallas | Endpoints principales |
|---|---|---|
| Administrador | Inicio, Pedidos, Productos (aprobar/rechazar), Incidencias, Clientes, Vendedores (alta, suspender) | `/reportes/resumen`, `/pedidos`, `/productos`, `/incidencias`, `/usuarios`, `/vendedores` |
| Vendedor | Panel, Productos, Agregar producto, Inventario, Pedidos (preparar y enviar), Ventas, Configuración (dirección de origen) | `/productos`, `/pedidos/{id}`, `/pedidos/{id}/envio`, `/vendedores/{id}/estadisticas` |
| Comprador | Registro, Accesibilidad, Intereses, Catálogo, Detalle, Carrito, Pago, Mis pedidos, Seguimiento, Direcciones | `/usuarios`, `/usuarios/me/*`, `/carrito`, `/compras`, `/compras/{id}/pagos`, `/pedidos` |

Estructura de `src/`:
`api/` (cliente HTTP y endpoints) · `auth/` (sesión) · `components/` (UI reutilizable) · `layouts/` · `pages/{admin,vendedor,cliente}` · `utils/`.

## Seguridad: qué se hizo y por qué

**Sesión y token**
- El token JWT viaja en una **cookie `HttpOnly` + `SameSite=Strict` + `Path=/api`** que pone el API. El JavaScript
  de la página no puede leerla, así que aunque hubiera una inyección de código (XSS) no se puede robar el token.
  No se usa `localStorage` ni `sessionStorage`.
- **Protección CSRF:** toda escritura autenticada con cookie exige la cabecera `X-Requested-With`. Un sitio ajeno
  no puede añadirla sin pasar el control de CORS, que solo permite los orígenes de `CORS_ORIGENES`.
- **Cerrar sesión** (`DELETE /sesiones/actual`) borra la cookie. Si el API responde 401, la interfaz muestra
  "Tu sesión expiró".
- La **clave que firma los JWT** ahora tiene 64 caracteres aleatorios. Si falta o es débil (< 32), el API usa una
  aleatoria temporal y avisa en el log. Antes era una clave conocida de 21 caracteres.

**API**
- **Límite de intentos de login:** 5 fallos por IP + correo en 15 minutos → `429`. Así se frena la fuerza bruta.
- **CORS** restringido a `CORS_ORIGENES`, nunca `*`.
- **Cabeceras:** `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Cache-Control: no-store`
  en datos personales, y CSP en las respuestas del API.
- El `.env` **se carga de verdad** (antes no se cargaba y el API usaba los valores por defecto). Tiene permisos
  `600` y está en `.gitignore`.
- Swagger (`/docs`) se puede apagar en producción con `DOCS_HABILITADOS=false`.

**Interfaz**
- React escapa todo el texto. No se usa `dangerouslySetInnerHTML`; el prototipo HTML armaba la página con
  `innerHTML`, y eso sí era vulnerable a XSS.
- Los IDs en URLs se codifican (`encodeURIComponent` / `URLSearchParams`).
- Las imágenes solo se muestran si la URL es `https://`, con `referrerPolicy="no-referrer"`.
- El pago es simulado y **no pide número de tarjeta ni CVV**: esos datos nunca deben pasar por nuestro servidor
  (PCI-DSS).
- Ocultar botones según el rol es solo comodidad visual: **el API valida el rol en cada petición**. Se probó que
  un comprador recibe 403 al intentar aprobar productos o listar usuarios.
- Mensajes de login genéricos ("correo o contraseña incorrectos"), para no revelar qué correos existen.
- El servidor de desarrollo escucha solo en `localhost`. `npm run build && npm run preview` sirve la versión de
  producción con una **Content-Security-Policy** estricta.

**Para producción (no aplica en la demo local)**
- Servir por **HTTPS** y poner `COOKIE_SEGURA=true`.
- Servir `dist/` y `/api` desde el mismo dominio (nginx/Caddy) con las cabeceras de `vite.config.js`.
- Cambiar la contraseña del admin inicial y `SIMULADOR_API_KEY` (siguen con los valores de ejemplo).
- Si se usa más de un proceso de uvicorn, mover el contador de intentos de login a Redis o a la BD.

## Base de datos

Se encontró que la BD `ecomerce` (creada con `ecomerce_schema.sql`) **no coincidía con el API**. Le faltaban
17 columnas, `usuarios.preferencias_interfaz` era `varchar` en vez de `json`, y el seed usaba otros nombres de
estado (`'EN PREPARACION'`, `'PENDIENTE'`…). Se corrigió con:

- `../migracion_bd_para_api_2026-11-30.sql`: solo agrega columnas y convierte `preferencias_interfaz` a JSON.
  Es idempotente.
- `../normalizacion_estados_seed_2026-11-30.sql`: renombra los estados a los del API.
- `../ecomerce_schema.sql` y `../ecommerce_seed.sql` actualizados. Los originales se conservan como `*.ANTES-*.sql`.
- Respaldo completo previo: `../respaldo_bd_ecomerce_2026-11-30.dump`
  (restaurar: `pg_restore -h localhost -U postgres -c -d ecomerce respaldo_bd_ecomerce_2026-11-30.dump`).

## Limitaciones conocidas (el API no tiene endpoint para esto)

- Del prototipo no se pasaron: calificaciones con estrellas, gráfica de ventas por día, "ofertas del día",
  editar nombre/descripción de la tienda, imágenes adjuntas en incidencias y "verificar nuevos vendedores"
  (el admin da de alta vendedores directamente).
- El motivo de suspensión de usuarios y vendedores no se guarda: el API solo guarda el nuevo estado.
- Los usuarios del seed (`*@tienda.test`) tienen hashes de contraseña de ejemplo y **no pueden iniciar sesión**.
  Sus productos tienen stock 0.
