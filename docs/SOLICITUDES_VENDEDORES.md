# Solicitudes de cuentas de vendedor

## Flujo

- Acceso principal → Ingresar como vendedor → Crear cuenta de vendedor.
- El formulario solicita nombre, apellidos, correo, edad, contraseña, nombre de tienda y descripción. La confirmación de contraseña se comprueba localmente y no se envía a la API.
- La API valida los datos, guarda el hash de la contraseña y registra usuario y vendedor con estado PENDIENTE en una sola transacción. Se genera un aviso interno para administradores activos. No se crea una sesión.
- El administrador abre Vendedores y revisa la información. Puede autorizar (ACTIVO) o rechazar (RECHAZADO), con confirmación visual. La decisión se aplica a ambos registros. En PostgreSQL la fila de vendedor se bloquea durante la decisión para evitar decisiones simultáneas.
- Una cuenta pendiente o rechazada no puede iniciar sesión por ningún acceso ni usar una sesión válida. El portal exclusivo también verifica que la cuenta tenga el rol VENDEDOR. No se expone el hash de la contraseña.
- Solo el administrador decide solicitudes. Las operaciones normales de suspensión y activación no permiten saltarse la revisión. Los vendedores previamente autorizados mantienen su cuenta y sus productos.

## Contratos de API

Prefijo `/api/v1`.

| Método y ruta | Permiso | Comportamiento |
|---|---|---|
| `POST /vendedores/solicitudes` | Público | Recibe datos de la tienda, crea una solicitud pendiente y devuelve un mensaje, sin token |
| `GET /vendedores?estado=PENDIENTE` | Administrador | Lista solicitudes |
| `PATCH /vendedores/{id_vendedor}/solicitud` | Administrador | Recibe `{"estado":"ACTIVO"}` o `{"estado":"RECHAZADO"}`; solo decide una solicitud pendiente |
| `POST /sesiones` | Público | Conserva el contrato anterior y admite `rol: "VENDEDOR"` para el portal exclusivo |

Se conserva `POST /vendedores` como contrato administrativo anterior, sin botón de alta manual en la nueva interfaz. Los estados se almacenan en columnas existentes; no se requiere migración. No se implementa verificación documental, envío externo de correo ni reapertura de solicitudes rechazadas.

## Archivos modificados respecto a E-commerce_ProyectoFinal.zip

Backend:
- `api/app/models/vendedor.py`
- `api/app/schemas/usuario.py`
- `api/app/schemas/auth.py`
- `api/app/services/usuario_service.py`
- `api/app/services/auth_service.py`
- `api/app/routers/vendedores.py`
- `api/app/routers/sesiones.py`
- `api/app/utils/seguridad.py`
- `api/app/tests/test_solicitudes_vendedor.py` (nuevo)

Frontend:
- `web/src/App.jsx`
- `web/src/api/endpoints.js`
- `web/src/auth/AuthContext.jsx`
- `web/src/pages/Acceso.jsx`
- `web/src/pages/RegistroVendedor.jsx` (nuevo)
- `web/src/pages/admin/Vendedores.jsx`
- `web/src/pages/admin/Inicio.jsx`
- `web/src/pages/vendedor/Panel.jsx`
- `web/src/acceso-vendedor.css` (nuevo)

Documentación: este archivo y `LEEME_PROYECTO_FINAL.md` (raíz del ZIP completo).

Para subir a GitHub, trabaja en una rama y copia solo los archivos anteriores al repositorio existente, sin credenciales, datos locales ni `.env`. Conserva `.git`, revisa `git diff` y prueba antes de fusionar.
