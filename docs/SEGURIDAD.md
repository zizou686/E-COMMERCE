# Seguridad de E-COMERCE

Este documento reúne los riesgos de seguridad del sistema, cómo se mitigan en el
código y qué queda pendiente para un despliegue real. Cada medida indica el
archivo donde está implementada y, cuando existe, la prueba automatizada que la
verifica (`api/app/tests/`).

## 1. Alcance y activos

**Componentes:** API REST (FastAPI + SQLAlchemy, `api/`), interfaz web (React +
Vite, `web/`) y base de datos PostgreSQL (`database/`).

| Activo | Por qué importa |
|---|---|
| Cuentas y contraseñas | Dan acceso a compras, datos personales y paneles de vendedor/administrador |
| Datos personales | Nombre, correo, edad, direcciones de envío e historial de compras |
| Pedidos, pagos y envíos | Integridad del dinero y de la entrega |
| Catálogo e inventario | Precios y existencias que deciden lo que se cobra |
| Panel de administración | Puede suspender usuarios, aprobar productos y resolver incidencias |
| Secretos de configuración | `SECRET_KEY` (firma de sesiones), credenciales de BD, clave del simulador de envíos |

**Actores:** comprador, vendedor, administrador, simulador de paquetería
(webhook) y atacante externo (anónimo o con una cuenta propia).

## 2. Identificación de riesgos

Clasificación según [OWASP Top 10 (2021)](https://owasp.org/Top10/).
Probabilidad e impacto son estimaciones del equipo: **A** alta, **M** media,
**B** baja. «Nivel» es el riesgo antes de las medidas.

| ID | Riesgo | OWASP | Prob. | Impacto | Nivel | Mitigación en el sistema |
|---|---|---|---|---|---|---|
| R1 | Un usuario ve o modifica pedidos, compras, carrito o direcciones de otro (IDOR) | A01 Control de acceso | A | A | **Alto** | Cada consulta filtra por el usuario de la sesión (`pedido_service.obtener_autorizado`, `obtener_de_vendedor`, `obtener_compra`); los recursos ajenos responden 404/403 |
| R2 | Un comprador o vendedor usa funciones de administrador | A01 | M | A | **Alto** | Dependencias por rol `requiere_roles`, `admin_actual`, `vendedor_actual` (`utils/permisos.py`); el registro no acepta roles |
| R3 | Inyección SQL en búsquedas y filtros | A03 Inyección | M | A | **Alto** | Todo el acceso a datos usa el ORM con consultas parametrizadas; no hay SQL armado con cadenas |
| R4 | XSS: un nombre o descripción de producto ejecuta código en otro navegador | A03 | M | A | **Alto** | React escapa todo el texto; no se usa `dangerouslySetInnerHTML`; CSP `script-src 'self'` en producción (`web/vite.config.js`); la sesión es HttpOnly, así que un script no puede leerla |
| R5 | Robo de la sesión | A07 Autenticación | M | A | **Alto** | JWT en cookie HttpOnly + `SameSite=Strict` + `Secure`; el token nunca se guarda en `localStorage`; expira en 120 min |
| R6 | CSRF: un sitio ajeno hace compras con la sesión del usuario | A01 | M | A | **Alto** | Escrituras con cookie exigen la cabecera `X-Requested-With`; CORS solo permite los orígenes de `CORS_ORIGENES` (nunca `*`) |
| R7 | Fuerza bruta contra el inicio de sesión | A07 | A | M | **Alto** | Máximo 5 intentos fallidos por IP + correo cada 15 min, con respuesta 429 (`utils/limite_login.py`) |
| R8 | Robo de contraseñas si se filtra la base de datos | A02 Fallas criptográficas | B | A | **Medio** | PBKDF2-HMAC-SHA256 con 260 000 iteraciones y sal aleatoria por usuario; comparación en tiempo constante (`utils/seguridad.py`) |
| R9 | Clave de firma débil o conocida permite falsificar sesiones | A02 | M | A | **Alto** | Si `SECRET_KEY` falta, mide menos de 32 caracteres o es el valor de ejemplo, se reemplaza por una aleatoria y se registra una advertencia (`config.py`) |
| R10 | Manipulación del precio o total desde el navegador | A04 Diseño inseguro | M | A | **Alto** | El total se calcula en el servidor con los precios de la BD y se vuelve a verificar al pagar (`pedido_service`) |
| R11 | Datos inválidos o enormes (cantidades negativas, textos gigantes) | A03 / A04 | A | M | **Alto** | Esquemas Pydantic con tipos, longitudes y rangos; errores 422 uniformes |
| R12 | Webhook de envíos falsificado | A07 | M | M | **Medio** | Cabecera `X-API-Key` comparada en tiempo constante (`routers/webhooks.py`) |
| R13 | Clickjacking, sniffing de tipos o caché de datos personales | A05 Configuración | M | M | **Medio** | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` en la API (`main.py`) |
| R14 | Exposición de información interna en errores o documentación | A05 | M | B | **Medio** | Errores en formato *problem details* sin trazas; Swagger desactivable con `DOCS_HABILITADOS=false`; sin *source maps* en producción |
| R15 | Secretos subidos al repositorio | A05 | M | A | **Alto** | `.env` en `.gitignore`; solo se publica `.env.example` |
| R16 | Dependencias con vulnerabilidades conocidas | A06 Componentes vulnerables | M | M | **Medio** | Dependencias declaradas en `requirements.txt` y `package-lock.json`; ver riesgos residuales |
| R17 | Acciones sin rastro (no se sabe quién hizo qué) | A09 Registro y monitoreo | M | M | **Medio** | Historial de estados de pedido con fechas e incidencias con usuario que las resolvió; ver riesgos residuales |
| R18 | Cuenta suspendida que sigue operando | A01 | B | M | **Bajo** | Cada petición verifica que el usuario siga `ACTIVO` y el vendedor esté activo (`get_usuario_actual`, `vendedor_de`) |

## 3. Protección de datos

| Dato | Medida |
|---|---|
| Contraseñas | Solo se guarda el hash PBKDF2-SHA256 (260 000 iteraciones, sal de 16 bytes); nunca se devuelven en la API |
| Sesión | Token firmado (HS256) que solo contiene id de usuario, roles y expiración; viaja en cookie HttpOnly, `Secure` y `SameSite=Strict`, limitada a la ruta `/api` |
| Datos personales en tránsito | Cookie `Secure` (solo HTTPS) en producción; `COOKIE_SEGURA=false` únicamente para desarrollo en `localhost` |
| Datos personales en el navegador | Las respuestas de la API llevan `Cache-Control: no-store`; la interfaz no guarda datos personales en `localStorage` ni `sessionStorage` |
| Datos expuestos por la API | Esquemas de salida explícitos (`UsuarioOut`, etc.): solo se devuelve lo necesario; cada usuario solo consulta lo suyo |
| Minimización | Se pide la edad (para adaptar la interfaz y filtrar productos), no la fecha de nacimiento; el pago lo procesa un simulador externo y el sistema no guarda datos de tarjeta |
| Secretos | Viven en `api/.env` (fuera del repositorio); `.env.example` documenta cada variable sin valores reales |
| Datos de prueba | `CUENTAS_DEMO.txt` y los datos de `database/ecommerce_seed.sql` son ficticios y solo para el entorno local; el seed usa hashes falsos que no permiten iniciar sesión |

## 4. Autenticación y autorización

- **Inicio de sesión:** `POST /api/v1/sesiones` valida correo y contraseña,
  aplica el límite de intentos y crea la cookie. `DELETE /api/v1/sesiones/actual`
  la borra.
- **Clientes que no son navegador** (Swagger, pruebas) pueden enviar el token en
  `Authorization: Bearer`; en ese caso no aplica CSRF porque no hay cookie.
- **Roles:** `COMPRADOR`, `VENDEDOR` y `ADMINISTRADOR`. Cada ruta declara qué
  roles acepta; una petición sin el rol correcto recibe 403.
- **Propiedad de los recursos:** además del rol, los servicios comprueban que el
  pedido, la compra o el producto pertenezcan al usuario o vendedor de la sesión.
- **Estado de la cuenta:** un usuario o vendedor suspendido no puede iniciar
  sesión ni usar un token que ya tenía.
- **Administrador inicial:** se crea al arrancar solo si `ADMIN_CORREO` y
  `ADMIN_CONTRASENA` están definidos y el correo no existe.

## 5. Validación de entrada

- Todos los cuerpos de petición pasan por modelos Pydantic (`api/app/schemas/`):
  - correos con `EmailStr`; contraseñas de 8 a 128 caracteres;
  - edad entre 1 y 120; código postal `^\d{5}$`;
  - precio mayor que 0 con 2 decimales; existencias y cantidades no negativas
    (carrito: 1 a 999);
  - longitudes máximas en todos los textos (nombres 100–150, etc.).
- Los parámetros de ruta y consulta tienen tipo (por ejemplo, ids enteros) y la
  paginación tiene límites.
- Un dato inválido responde **422** con la lista de campos y nunca llega a la BD.
- La interfaz valida también en el navegador (campos obligatorios, errores por
  campo), pero la validación que cuenta es la del servidor.

## 6. Seguridad de la aplicación

| Medida | Dónde |
|---|---|
| CORS con lista de orígenes y credenciales | `api/app/main.py`, variable `CORS_ORIGENES` |
| Protección CSRF por cabecera + `SameSite=Strict` | `api/app/utils/seguridad.py` |
| Cabeceras de seguridad en la API | `api/app/main.py` (`cabeceras_seguridad`) |
| CSP estricta en la interfaz publicada | `web/vite.config.js` (`preview`); el servidor de producción debe enviar las mismas cabeceras |
| Fuentes servidas desde el propio sitio | `@fontsource` en `web/`; la CSP no permite orígenes externos |
| Servidor de desarrollo solo en `localhost` | `web/vite.config.js` |
| Formato de error único sin trazas internas | `api/app/utils/excepciones.py` |
| Swagger desactivable | `DOCS_HABILITADOS` |

## 7. Pruebas de seguridad

Se ejecutan con `cd api && pytest` (usan SQLite temporal).

| Prueba | Qué verifica |
|---|---|
| `test_seguridad.py::test_login_crea_cookie_httponly_strict` | La cookie de sesión es HttpOnly y SameSite=Strict |
| `test_seguridad.py::test_cookie_autentica_lecturas_sin_cabecera_bearer` | La cookie basta para leer |
| `test_seguridad.py::test_escritura_con_cookie_exige_cabecera_csrf` | Escribir con cookie sin cabecera CSRF da 403 |
| `test_seguridad.py::test_bearer_no_necesita_csrf` | Los clientes con Bearer no dependen de la cookie |
| `test_seguridad.py::test_cerrar_sesion_borra_cookie` | Cerrar sesión elimina la cookie |
| `test_seguridad.py::test_limite_de_intentos_fallidos` | Tras 5 fallos responde 429 |
| `test_seguridad.py::test_cabeceras_de_seguridad` | La API envía las cabeceras de seguridad |
| `test_seguridad.py::test_cors_solo_origenes_permitidos` | Un origen no permitido no recibe permiso CORS |
| `test_seguridad.py::test_clave_debil_se_reemplaza` | Una `SECRET_KEY` débil no se usa |
| `test_admin.py`, `test_carrito.py`, `test_envios.py`, `test_pedidos.py` | Rutas de administrador, carrito, envíos y pedidos rechazan con 403 a roles sin permiso |

## 8. Riesgos residuales y recomendaciones para producción

| Riesgo | Situación actual | Recomendación |
|---|---|---|
| Cierre de sesión | Borra la cookie, pero el token sigue siendo válido hasta que expira (máx. 120 min) | Lista de tokens revocados o sesiones en BD |
| Límite de intentos | Se guarda en memoria: vale para un solo proceso y se reinicia con el servidor | Moverlo a Redis o a la BD |
| Enumeración de correos por tiempo | Si el correo no existe no se calcula el hash, así que la respuesta es más rápida | Calcular un hash ficticio también en ese caso |
| URLs de imágenes y etiquetas | Se aceptan como texto sin validar formato ni cantidad máxima | Validar que sean URL `https:` y limitar el número de elementos |
| Auditoría | No hay bitácora de accesos ni de acciones del administrador | Registrar inicios de sesión, fallos y cambios de estado con usuario e IP |
| Dependencias | No hay revisión automática de vulnerabilidades | Ejecutar `pip-audit` y `npm audit` en cada entrega o en CI |
| HTTPS | En desarrollo todo es HTTP en `localhost` | Publicar detrás de un proxy con TLS (nginx o Caddy) y `COOKIE_SEGURA=true` |
| Valores de ejemplo | `.env.example` y `CUENTAS_DEMO.txt` traen valores de demostración para el ejercicio escolar | En un despliegue real, generar `SECRET_KEY`, contraseña de administrador y `SIMULADOR_API_KEY` nuevos |

## 9. Lista de verificación para desplegar

- [ ] `SECRET_KEY` aleatoria de 48+ caracteres
- [ ] `ADMIN_CONTRASENA` y `SIMULADOR_API_KEY` nuevas, distintas de las de ejemplo
- [ ] `COOKIE_SEGURA=true` y sitio servido por HTTPS
- [ ] `CORS_ORIGENES` solo con el dominio real
- [ ] `DOCS_HABILITADOS=false`
- [ ] El servidor web envía la CSP y las cabeceras de `web/vite.config.js`
- [ ] Usuario de PostgreSQL con permisos solo sobre la base `ecomerce`
- [ ] `pip-audit` y `npm audit` sin vulnerabilidades altas
