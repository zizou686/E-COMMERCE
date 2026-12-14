SIMULADOR DE ENTREGAS INTEGRADO — Windows / PowerShell

Proyecto original Tkinter conservado. Se añade una API FastAPI independiente.
No se usan datos ficticios ni se conecta directamente a PostgreSQL.

1. Extrae este ZIP fuera de E-COMMERCE y abre SimuladorEntregasIntegrado en VS Code.
2. Desde esa carpeta:
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   Copy-Item .env.example .env
3. Abre .env. Pon exactamente la misma SIMULADOR_API_KEY que tienes en E-COMMERCE/api/.env.
   Mantén ECOMMERCE_URL=http://127.0.0.1:8000 y SIMULADOR_URL=http://127.0.0.1:8001.
4. Inicia el servidor del simulador, en una terminal:
   .\.venv\Scripts\python.exe -m uvicorn api_simulador:app --host 127.0.0.1 --port 8001
   Comprueba http://127.0.0.1:8001/health. No cierres esa terminal.
5. En E-COMMERCE/api/.env configura SIMULADOR_URL=http://127.0.0.1:8001 y la misma clave.
   Reinicia el backend de E-COMMERCE. Mantén React y PostgreSQL activos.
6. En otra terminal del simulador ejecuta:
   .\.venv\Scripts\python.exe main.py
7. Realiza una compra ficticia nueva; vendedor con dirección de origen, prepara el pedido y registra envío.
   Pulsa Actualizar en el simulador. Selecciona el pedido y confirma su entrega.
   Recarga el seguimiento en el e-commerce; debe aparecer ENTREGADO.

La API principal genera la fecha de envío y estimada. El simulador conserva el identificador y notifica el webhook.
La fecha de entrega mostrada en la interfaz es la hora local de recepción de la confirmación; PostgreSQL guarda su propia fecha oficial.
Si falla la confirmación, se conserva ENVIADO y puedes reintentar. Si el registro previo no se confirmó en PostgreSQL, el webhook puede rechazarlo.
No aparecen envíos creados antes de conectar el simulador. No se incluye el nombre del comprador porque el contrato API no lo envía.
El archivo datos/envios_integrados.json se crea automáticamente. Si reinicias la base de pruebas desde cero, detén ambos servidores y archiva ese archivo antes de reutilizar IDs. Nunca borres envíos de una base activa.
No uses --workers mayor que 1: el archivo JSON está protegido con un bloqueo dentro de un solo proceso.
Pruebas locales: configurar .env primero, ejecutar .\.venv\Scripts\python.exe -m unittest -v test_integracion.py
