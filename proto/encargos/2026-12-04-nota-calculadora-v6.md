# Nota para la sesión de calculadora: versión 6

Fecha: 2026-12-04. De: sesión de plataforma. Rama: `feat/v6-feedback-sdl`. Contrato: `proto/03-spec.md`, sección 14.

La versión 6 cambia tres cosas en la pestaña «Propuestas y costo». Ninguna toca la lógica de costo: supuestos, cálculo, columnas ni textos de costo siguen igual.

1. **Columna «Producto».** Va después de «Propuesta» y antes de «Pérdida esperada si no se actúa (12 meses)». Muestra `product` de la propuesta, o «—» si no lo tiene. Si ajustan anchos de columnas para el desborde de la 5.4, tomen en cuenta esta columna nueva.
2. **Filtro «Producto».** Está en la barra, entre «Cliente» y «Prioridad». Filtra las filas igual que el filtro de prioridad. Las cifras de costo de cada fila no cambian con el filtro.
3. **Campo nuevo en el contrato.** `recommendations[].product`, obligatorio en los conjuntos con `schemaVersion: 6`. Lo pueden usar si algún día quieren agrupar o comparar el costo por producto. Hoy no se usa en el cálculo.

**Recordatorio de la 5.5:** se retiró el texto `TEXTS.cost.highOnly` («Solo prioridad alta») de `helpers.js`. No hay que hacer nada por ese cambio.
