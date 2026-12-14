# E-commerce — Proyecto final

Esta copia conserva el código de la aplicación y del simulador tal como estaba en el ZIP original, salvo la eliminación de un componente React que no tenía referencias y del generador de cambios ya aplicados. Conserva los documentos, pruebas, datos del simulador y los dos archivos `.env` locales. No incluye los entornos virtuales, `node_modules`, `dist`, las cachés, los respaldos de revisión ni `.git`. El ZIP original sigue siendo el respaldo y conserva su historial de Git.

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

Los archivos conservados se verifican por contenido contra el ZIP original. No se han cambiado rutas, estados de pedidos, reglas de negocio, configuraciones, SQL ni almacenamiento del simulador.
