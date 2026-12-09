# Expande cotizacion.jsonld: cada clave corta se convierte en su IRI completo (sin red: el contexto va incluido).
import json
from pyld import jsonld
doc = json.load(open('cotizacion.jsonld', encoding='utf-8'))
exp = jsonld.expand(doc)
def mostrar(nodo, sangria=''):
    for k, v in nodo.items():
        if isinstance(v, list) and v and isinstance(v[0], dict) and ('@value' not in v[0]) and ('@id' not in v[0] or len(v[0]) > 1):
            print(f'{sangria}{k}'); mostrar(v[0], sangria + '    ')
        else:
            val = v[0].get('@value', v[0].get('@id')) if isinstance(v, list) and isinstance(v[0], dict) else v
            print(f'{sangria}{k} = {val}')
mostrar(exp[0])
