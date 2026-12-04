# Criterio de prioridad

Provisional hasta que se cierre PA-05 (responsable: Álvaro Baudrit). Si cambia, actualizar este archivo y el texto de `criterion` al final, en el mismo cambio.

## Reglas

Aplicar en orden; la primera que se cumple da la prioridad y la razón.

| Prioridad | Cuándo | `priorityReason` | `riskCategory` |
|---|---|---|---|
| `high` | Producto, sistema operativo o firmware fuera de soporte del fabricante, o que sale de soporte en los próximos 6 meses. | «Producto fuera de soporte» | `unsupported_product` |
| `high` | Dos o más incidentes con la misma causa en las bitácoras del periodo. | «Falla recurrente en bitácoras» | `recurring_failure` |
| `high` | Riesgo directo de pérdida de datos: respaldos que fallan o réplica de la base de datos detenida. | «Riesgo de pérdida de datos» | `data_loss` |
| `high` | Componente crítico sin redundancia: sin réplica, sin nodo de contingencia o con el componente redundante caído o dañado. | «Componente crítico sin redundancia» | `no_redundancy` |
| `high` | Hallazgo de prioridad media que se repite en 3 o más informes sin atenderse. | «Hallazgo repetido sin atender» | `repeated_finding` |
| `medium` | Capacidad al 80% o más (disco, memoria, licencias), o con tendencia a llegar al límite antes del próximo preventivo. | «Capacidad al límite» | `capacity_limit` |
| `medium` | Certificado, licencia o garantía que vence en los próximos 90 días. | «Vencimiento próximo» | `upcoming_expiration` |
| `medium` | Solicitud de servicio o tarea abierta en bitácora que sigue sin cerrarse. | «Pendiente abierto en bitácora» | `open_ticket` |
| `medium` | Un incidente aislado cuya causa coincide con un hallazgo del preventivo. | «Hallazgo confirmado por incidente» | `confirmed_by_incident` |
| `medium` | Otro hallazgo técnico del preventivo que pide una acción. | «Hallazgo del preventivo» | `pm_finding` |
| `low` | Hallazgo de baja prioridad que se repite en 3 o más informes sin atenderse. | «Mejora repetida sin atender» | `improvement` |
| `low` | Mejora sugerida, buena práctica, documentación u optimización sin riesgo inmediato. | «Mejora sugerida» | `improvement` |

Notas:

- Si una propuesta cumple reglas de dos niveles, gana la más alta.
- Casos que se confunden:
  - Si el informe pide dos cosas en una sola acción (por ejemplo, «ampliar el filesystem y definir la depuración automática»), es una sola propuesta, no dos.
  - Memoria o disco altos en un nodo que funciona es «Capacidad al límite», aunque sea el nodo de contingencia. «Componente crítico sin redundancia» es solo cuando falta la redundancia o está caída.
  - Un certificado ya vencido que no se usa y solo hay que eliminar es «Mejora sugerida». «Vencimiento próximo» es para lo que vence en los próximos 90 días y está en uso.
- Ante la duda entre dos niveles, elegir el más alto y decirlo en el resumen de cierre para que la persona responsable lo revise.
- `priorityReason` es corta (hasta 6 palabras), sin punto final. Usar las razones de la tabla tal cual: el portal deduce la categoría de costo a partir de ellas si falta `riskCategory`. Si ninguna describe bien el caso, usar una frase equivalente y avisarlo en el cierre.
- `riskCategory` es la clave de la calculadora del costo de no actuar (versión 5.2 del portal, `proto/03-spec.md`, sección C3.3). Va siempre con la razón de su fila. Si se cambia la tabla, revisar que siga coincidiendo con esa sección.

## Texto de `criterion`

`radar-mp-sesion` copia este texto tal cual al campo `criterion` del `session.json`; el portal lo muestra sobre la lista:

```text
Criterio de prioridad (provisional): Alta, producto fuera de soporte, falla recurrente en bitácoras, riesgo de pérdida de datos o hallazgo repetido sin atender. Media, capacidad al límite, vencimiento próximo, pendiente abierto en bitácora u otro hallazgo del preventivo. Baja, mejora sugerida.
```
