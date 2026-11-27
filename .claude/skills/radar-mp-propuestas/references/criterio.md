# Criterio de prioridad

Provisional hasta que se cierre PA-05 (responsable: Álvaro Baudrit). Si cambia, actualizar este archivo y el texto de `criterion` al final, en el mismo cambio.

## Reglas

Aplicar en orden; la primera que se cumple da la prioridad y la razón.

| Prioridad | Cuándo | `priorityReason` |
|---|---|---|
| `high` | Producto, sistema operativo o firmware fuera de soporte del fabricante, o que sale de soporte en los próximos 6 meses. | «Producto fuera de soporte» |
| `high` | Dos o más incidentes con la misma causa en las bitácoras del periodo. | «Falla recurrente en bitácoras» |
| `high` | Riesgo directo de pérdida de datos o de servicio sin respaldo: respaldos que fallan, sin redundancia en un componente crítico, componente dañado en espera de reemplazo. | «Riesgo de pérdida de datos» o «Componente crítico sin redundancia» |
| `high` | Hallazgo de prioridad media que se repite en 3 o más informes sin atenderse. | «Hallazgo repetido sin atender» |
| `medium` | Capacidad al 80% o más (disco, memoria, licencias), o con tendencia a llegar al límite antes del próximo preventivo. | «Capacidad al límite» |
| `medium` | Certificado, licencia o garantía que vence en los próximos 90 días. | «Vencimiento próximo» |
| `medium` | Solicitud de servicio o tarea abierta en bitácora que sigue sin cerrarse. | «Pendiente abierto en bitácora» |
| `medium` | Un incidente aislado cuya causa coincide con un hallazgo del preventivo. | «Hallazgo confirmado por incidente» |
| `medium` | Otro hallazgo técnico del preventivo que pide una acción. | «Hallazgo del preventivo» |
| `low` | Hallazgo de baja prioridad que se repite en 3 o más informes sin atenderse. | «Mejora repetida sin atender» |
| `low` | Mejora sugerida, buena práctica, documentación u optimización sin riesgo inmediato. | «Mejora sugerida» |

Notas:

- Si una propuesta cumple reglas de dos niveles, gana la más alta.
- Ante la duda entre dos niveles, elegir el más alto y decirlo en el resumen de cierre para que la persona responsable lo revise.
- `priorityReason` es corta (hasta 6 palabras), sin punto final. Si ninguna razón de la tabla describe bien el caso, usar una frase equivalente y avisarlo en el cierre.

## Texto de `criterion`

`radar-mp-sesion` copia este texto tal cual al campo `criterion` del `session.json`; el portal lo muestra sobre la lista:

```text
Criterio de prioridad (provisional): Alta, producto fuera de soporte, falla recurrente en bitácoras, riesgo de pérdida de datos o hallazgo repetido sin atender. Media, capacidad al límite, vencimiento próximo, pendiente abierto en bitácora u otro hallazgo del preventivo. Baja, mejora sugerida.
```
