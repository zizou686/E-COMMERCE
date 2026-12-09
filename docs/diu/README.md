# Diseño de Interfaces de Usuario (DIU)

Docente: Jorge Ernesto González Díaz · Etiqueta de entrega: `diu-v1.0`

| Archivo / carpeta | Contenido |
|---|---|
| [`reporte/ProyectoFinal_DIU_ECOMERCE.pdf`](reporte/ProyectoFinal_DIU_ECOMERCE.pdf) | **Reporte final** (entregable) |
| `reporte/ProyectoFinal_DIU_ECOMERCE.docx` | Versión editable del reporte final |
| `reporte/fuente/` | Fuente del reporte (`reporte.html`, `estilos.css`) y scripts que generan el PDF (`construir.mjs`) y el .docx (`construir_docx.mjs`) |
| `reporte/figuras/` | Figuras del reporte; `indice.md` las describe y `fuentes/` guarda cómo se generaron |
| `reporte/evidencias/` | Evidencias: resultados de axe, Lighthouse, pruebas de teclado, contraste y adaptación por edad |
| [`evaluacion_accesibilidad/ReporteEvaluacionFinal.docx`](evaluacion_accesibilidad/ReporteEvaluacionFinal.docx) | **Reporte de evaluación de accesibilidad** |
| `evaluacion_accesibilidad/antes/`, `despues/` | Capturas y mediciones antes y después de las mejoras |
| `evaluacion_accesibilidad/prueba_simulada/` | Evidencia de la prueba simulada con dos perfiles de usuario |

Las capturas generales de la interfaz están en [`../../design/capturas_interfaz/`](../../design/capturas_interfaz/).

## Regenerar el reporte final

```bash
cd docs/diu/reporte/fuente
npm install
node construir.mjs        # PDF
node construir_docx.mjs   # .docx
```

Los scripts de `reporte/figuras/fuentes/` usan rutas absolutas de la máquina
donde se generaron las figuras; las imágenes ya generadas están en `reporte/figuras/`.
