# E-commerce — Proyecto final

Esta versión se basa en E-commerce_ProyectoFinal.zip y añade el portal de vendedores con solicitudes de autorización. Las demás funcionalidades y el simulador se conservan. Conserva los documentos, pruebas, datos del simulador y los dos archivos `.env` locales. No incluye los entornos virtuales, `node_modules`, `dist`, las cachés, los respaldos de revisión ni `.git`. El ZIP original sigue siendo el respaldo y conserva su historial de Git.

## Ejecutar en Windows con Visual Studio Code

Requisitos: Python (con Tkinter), Node.js/npm compatible con el proyecto y PostgreSQL. Usa versiones compatibles con las que ya utilizabas. Abre esta carpeta en VS Code y conserva PostgreSQL en ejecución. La base PostgreSQL no está dentro del ZIP: si usas la misma computadora y la misma base, no vuelvas a importar el esquema ni el seed.

En la raíz de esta carpeta, abre una terminal de PowerShell y ejecuta los siguientes comandos para preparar y ejecutar el backend:

```powershell
cd E-COMMERCE\api
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

En otra terminal iniciada en la raíz:

```powershell
cd E-COMMERCE\web
npm.cmd ci
npm.cmd run build
npm.cmd run dev
```

En una tercera terminal iniciada en la raíz:

```powershell
cd SimuladorEntregasIntegrado
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn api_simulador:app --host 127.0.0.1 --port 8001
```

En una cuarta terminal iniciada en la raíz:

```powershell
cd SimuladorEntregasIntegrado
.\.venv\Scripts\python.exe main.py
```

Abre http://localhost:5173. La API principal está en http://127.0.0.1:8000/health y la del simulador en http://127.0.0.1:8001/health.

La instalación de dependencias solo se requiere la primera vez. Si cambias de computadora, revisa `DATABASE_URL` y la configuración de ambos `.env`; deben compartir la misma clave de integración. Para crear una base nueva, consulta `E-COMMERCE/README.md` y los scripts de `database/`. No importes los datos de ejemplo si quieres una base vacía. Las categorías agregadas manualmente a tu base no se exportan en este ZIP.

**Privacidad:** esta copia está preparada para uso local y contiene tus archivos `.env` originales, con credenciales. No la publiques ni la compartas sin retirarlos y sustituirlos por configuraciones de ejemplo seguras. Revisa también `CUENTAS_DEMO.txt` y las evidencias académicas antes de compartirla.

## Qué se eliminó

- Configuración local del editor: 1 archivos.
- Historial y metadatos de Git: 30 archivos.
- Cachés de Python: 68 archivos.
- Entornos virtuales de Python: 6079 archivos.
- Generador antiguo de mejoras ya aplicadas: 1 archivos.
- Compilación de Vite regenerable: 37 archivos.
- Dependencias de Node regenerables: 827 archivos.
- Componente sin referencias en la aplicación actual: 1 archivos.
- Respaldos antiguos de revisión: 102 archivos.

No se han cambiado los estados de pedidos, reglas de compras, configuraciones, SQL ni almacenamiento del simulador. Los cambios se concentran en el registro y autorización de vendedores.


## Nueva función: registro y autorización de vendedores

1. Cierra sesión y abre la página de acceso principal. Selecciona **Ingresar como vendedor**.
2. En el portal de vendedores, selecciona **Crear cuenta de vendedor** y completa los datos ficticios de una tienda de prueba. La edad debe ser de 18 a 120 años y la contraseña de 8 a 128 caracteres.
3. Pulsa **Enviar solicitud al administrador**. Verás una confirmación y no se abrirá una sesión automáticamente.
4. Intenta iniciar sesión antes de aprobar la solicitud: debe aparecer el aviso de autorización pendiente, sin acceso al panel.
5. Ingresa con el administrador. En Inicio verás un contador de solicitudes y una notificación. En Vendedores, filtra por Pendiente de autorización, abre el detalle y confirma Autorizar vendedor o Rechazar solicitud.
6. Vuelve al portal de vendedores. Una cuenta autorizada podrá iniciar sesión y verá una notificación de bienvenida. Una cuenta rechazada no podrá entrar. Para probar ambos resultados, utiliza dos correos ficticios distintos.

### Actualizar una instalación existente

No hace falta ejecutar SQL, volver a importar los datos, cambiar `.env` ni reinstalar dependencias si ya están instaladas. Los campos `estado` existentes admiten `PENDIENTE` y `RECHAZADO`. Detén API y React, respalda tu versión y copia los archivos modificados según la lista de `E-COMMERCE/docs/SOLICITUDES_VENDEDORES.md`; conserva los entornos virtuales locales. Reinicia la API, ejecuta `npm.cmd run build` en web y después `npm.cmd run dev`. Conserva el simulador tal como está.

Se mantiene el acceso de los vendedores existentes y se retira el botón de alta manual de la pantalla administrativa. El endpoint antiguo de alta, protegido para administradores, se conserva por compatibilidad con clientes y pruebas existentes; el flujo público nuevo siempre crea solicitudes pendientes. Una solicitud rechazada conserva su correo registrado y no puede autorizarse mediante el control de activación normal ni reenviarse con el mismo correo. No hay envío de correo electrónico externo: los avisos son internos del sistema. Para un despliegue público conviene añadir verificación de correo, protección contra registros abusivos y un procedimiento de revisión de rechazos.

### Pruebas de esta actualización

Desde `E-COMMERCE/api` con su entorno virtual:

```powershell
.\venv\Scripts\python.exe -m pytest -q app/tests
```

Resultado en entorno de prueba aislado: 64 pruebas de API (8 nuevas); 31 pruebas auxiliares Python, 5 JavaScript y 8 de simulador. Total: 108. Se utiliza SQLite de prueba, no PostgreSQL real. Se verificaron también la sintaxis y referencias locales del frontend. La compilación completa con Vite, la revisión visual y la integración con PostgreSQL en Windows siguen pendientes; las dependencias de Vite no estaban disponibles en la caché del entorno de comprobación.
