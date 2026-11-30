# Reporte de construcción: revisión 5.4

Fecha: 2026-11-30. Rama: `feat/calculadora-5-4`, que parte de `feat/v5-semana-de-uso` (`48e47cd`, con la 5.3). Spec 5.4 y matriz 5.4 aprobadas por Iván Castillero el 2026-11-30 (spec `45df6be3d73d`, matriz `bc88abd764d6`).

## Resultado

- `npm run test:ci`: 373 pruebas del sitio y 109 del backend, todas en verde.
- `verify.py`: 181 archivos revisados, 0 hallazgos.
- `BalanceTag.jsx` salió del proyecto (D-C30). Se guardó en el scratchpad de la sesión de la calculadora, sin borrarlo. También se quitaron sus reglas CSS y el ancho mínimo de 220 px de la 5.3.

## TC-F1-156: verificación del desborde en el navegador

Conjunto `T4K2Q8M1ZP`, Cliente Delta, panel «Ajustar supuestos» abierto en la segunda propuesta (`rec=r02`). Se mide:

- el exceso del recuadro de resultado: `scrollWidth` menos `clientWidth`;
- cuánto pasa la línea más larga de una celda de costo del borde interior de su columna.

| Ancho | Antes (5.3), panel | Antes (5.3), tabla | Después (5.4), panel | Después (5.4), tabla |
|---|---|---|---|---|
| 1024 px | 129 px | 52 px | 0 | 0 |
| 1280 px | 129 px | 20 px | 0 | 0 |
| 1440 px | 129 px | 0 | 0 | 0 |
| 1920 px | 129 px | 0 | 0 | 0 |

**Además se comprobó:**
- El panel muestra «Pérdida esperada ÷ inversión», «1.3» y el texto de la sección 12.3.
- La tabla no dice «Balance», «cuesta más» ni «Parecido».
- La página recargada ya no pide `BalanceTag`.

## Observaciones

- **Cifras partidas en pantallas angostas:** en 1024 px, «≈ 55 %» puede quedar partido en dos líneas, porque el texto se parte para no salir del recuadro. Se podría evitar con un espacio que no se parta entre el número y el «%». Es un cambio de texto menor, para una próxima revisión.
- **La guía todavía nombra el balance:** el punto 6 de «Cómo leer esta tabla» conserva el texto aprobado en la 5.3 («No entra en el balance.»). La palabra ya no corresponde a nada en pantalla. Conviene cambiarla en una próxima revisión por «No entra en la pérdida esperada».
