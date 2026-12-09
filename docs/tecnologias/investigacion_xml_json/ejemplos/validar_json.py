# Valida las solicitudes JSON contra cotizacion.schema.json (JSON Schema 2020-12).
import json, sys
from jsonschema import Draft202012Validator
esquema = json.load(open('cotizacion.schema.json', encoding='utf-8'))
Draft202012Validator.check_schema(esquema)
v = Draft202012Validator(esquema, format_checker=Draft202012Validator.FORMAT_CHECKER)
for archivo in sys.argv[1:]:
    datos = json.load(open(archivo, encoding='utf-8'))
    errores = sorted(v.iter_errors(datos), key=lambda e: list(e.absolute_path))
    print(f'### {archivo}: {"válido" if not errores else f"{len(errores)} errores"}')
    for e in errores:
        ruta = '/' + '/'.join(str(p) for p in e.absolute_path)
        print(f'  {ruta:<22} [{e.validator}] {e.message}')
