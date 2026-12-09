import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Cabeceras de seguridad que el servidor de desarrollo envía con la página.
// En producción, el servidor que publique la carpeta dist/ (nginx, Caddy...) debe enviar las mismas.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' data: https:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')
const SEGURIDAD = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' }

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const api = env.API_URL || 'http://127.0.0.1:8000'
  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,
      host: 'localhost', // solo accesible desde esta computadora (no se expone en la red)
      // El navegador habla SOLO con Vite (mismo origen); Vite reenvía /api al backend FastAPI.
      // Así la cookie de sesión (HttpOnly + SameSite=Strict) funciona sin abrir CORS.
      proxy: { '/api': { target: api, changeOrigin: false } },
      // En desarrollo no se aplica la CSP porque Vite inyecta un script inline para la recarga en caliente.
      headers: SEGURIDAD,
    },
    // `npm run build && npm run preview` sirve la versión de producción CON la CSP estricta.
    preview: { port: 4173, strictPort: true, host: 'localhost', proxy: { '/api': { target: api } },
               headers: { ...SEGURIDAD, 'Content-Security-Policy': CSP } },
    // Las fuentes se sirven como archivo (no como data:) para cumplir la CSP font-src 'self'.
    build: { sourcemap: false, assetsInlineLimit: (archivo) => (/\.(woff2?|ttf|otf)$/.test(archivo) ? false : undefined) },
  }
})
