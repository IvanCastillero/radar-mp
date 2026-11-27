# Propuesta: consolidar las categorías de riesgo

Versión 1 (2026-11-14). Borrador para decisión. **No está implementado** (D-C22 de `proto/03-spec.md`). Punto abierto: PA-C09.

Decide Iván Castillero, después de revisarlo con Álvaro Baudrit, porque toca el criterio de prioridad de los skills (PA-05 de F01).

## 1. Problema

Hoy hay 11 categorías (`RISK_CATEGORY_KEYS`). Cinco se pisan entre sí:

- **Mezclan el tipo de riesgo con la evidencia.** «Falla recurrente en bitácoras», «Hallazgo confirmado por incidente», «Hallazgo repetido sin atender», «Pendiente abierto en bitácora» y «Otro hallazgo del preventivo» no dicen qué puede fallar, sino cuánta evidencia hay de que falle. Una misma propuesta puede caer en dos de ellas.
- **El SDL tendría que calibrar 11 filas de supuestos** con criterios que no se distinguen bien, lo que hace más lenta la calibración (fase 2 del alcance).
- **«Repetido» describe la historia del hallazgo, no su riesgo.** Debería subir la probabilidad, no ser una categoría aparte.

## 2. Propuesta: 6 categorías calculables más «Mejora»

| Nueva categoría (clave) | Reúne a las actuales | Qué la distingue |
|---|---|---|
| Producto fuera de soporte (`unsupported_product`) | `unsupported_product` | Sin parches del fabricante: el riesgo crece con el tiempo. |
| Falla con antecedentes (`failure_with_history`) | `recurring_failure`, `confirmed_by_incident` | Ya hubo incidentes con esa causa. Es la probabilidad más alta. |
| Pérdida de datos o de servicio (`data_or_service_loss`) | `data_loss`, `no_redundancy` | Si ocurre, el impacto es grande (respaldos, redundancia). |
| Capacidad al límite (`capacity_limit`) | `capacity_limit` | Agotamiento previsible de disco, memoria o licencias. |
| Vencimiento próximo (`upcoming_expiration`) | `upcoming_expiration` | Fecha conocida: certificado, licencia o garantía. |
| Hallazgo técnico pendiente (`open_finding`) | `pm_finding`, `repeated_finding`, `open_ticket` | Hallazgo o tarea abierta sin antecedentes de falla. |
| Mejora (`improvement`) | `improvement` | No se calcula (D-C19). |

**«Repetido sin atender» como modificador.** Cuando un hallazgo se repite en 3 o más informes, se mantiene su categoría y se sube la probabilidad. Una regla simple: se suma un 50% a la probabilidad mínima y a la máxima, con un tope de 100%. Esto cambia el criterio de los skills, que hoy lo usan como razón de prioridad; la prioridad alta se puede conservar igual.

## 3. Valores provisionales sugeridos

Son ficticios, igual que la tabla actual. Para unir dos categorías se tomó el rango que cubre a las dos, recortado hacia el caso más común. Los valida Álvaro Baudrit.

| Categoría | Probabilidad (%) | Horas de caída (h) | Otros costos (USD) | Horas extra de GBM (h) | Horas para actuar (h) | Equipo o licencia (USD) |
|---|---|---|---|---|---|---|
| Producto fuera de soporte | 10 – 30 | 4 – 12 | 0 – 2,000 | 6 – 16 | 16 – 40 | 0 – 3,000 |
| Falla con antecedentes | 30 – 70 | 2 – 6 | 0 – 500 | 2 – 12 | 4 – 24 | 0 – 1,000 |
| Pérdida de datos o de servicio | 5 – 25 | 4 – 24 | 0 – 10,000 | 6 – 24 | 8 – 24 | 0 – 5,000 |
| Capacidad al límite | 30 – 60 | 1 – 4 | 0 – 500 | 2 – 6 | 4 – 12 | 0 – 2,000 |
| Vencimiento próximo | 50 – 90 | 1 – 8 | 0 – 1,000 | 2 – 8 | 2 – 6 | 500 – 3,000 |
| Hallazgo técnico pendiente | 5 – 30 | 0 – 4 | 0 – 500 | 1 – 6 | 2 – 12 | 0 – 500 |

## 4. Qué cambia si se aprueba

- **Spec y matriz** (se vuelven a aprobar):
  - `RISK_CATEGORY_KEYS`;
  - la tabla de `demo.json` y de `02-diseno.md`, sección 7;
  - la tabla de la sección C3.3 de la spec, que traduce `priorityReason` a categoría (todas las razones actuales caben en las 7 categorías);
  - los valores esperados de la sección C4.1 y de TC-F1-50 a 52.
- **Skills:** el criterio de `radar-mp-propuestas` (`references/criterio.md`) y, si se adopta el modificador, la razón «Hallazgo repetido sin atender».
- **Compatibilidad:** las claves viejas se pueden aceptar un tiempo como alias en el service, para no romper los `session.json` ya generados.

## 5. Preguntas para la decisión

1. ¿Se aceptan las 6 categorías calculables más «Mejora»?
2. ¿«Repetido sin atender» pasa a modificar la probabilidad, o sigue como categoría?
3. ¿Se implementa antes de las sesiones con el SDL, o después, con lo que aprendamos de los ajustes que hagan?
