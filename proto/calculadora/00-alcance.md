# Calculadora del costo de no actuar: alcance y enfoque

> **El prototipo se trabaja en su propia carpeta de proyecto:** `/Users/ivanmanuel/Radar MP Calculadora/`, con el brief, el diseño, la maqueta y las etapas siguientes. Aquí queda solo este documento de alcance.

Versión 1 (2026-11-12). Alcance y enfoque aprobados por Iván Castillero el 2026-11-12 (en el chat de la sesión). No es la aprobación de gbm-proto para construir.
Proyecto: Radar MP. Base: portal v2 cerrado (`proto/01..04`), que **no** se modifica con este documento.

## 1. Antecedentes

| Fuente | Qué dice |
|---|---|
| `proto/01-brief.md`, sección 7 | La calculadora quedó fuera de alcance del v2 y se apartó para la V3. |
| `proto/02-diseno.md`, sección 1 | El mockup de la reunión la incluye; el v2 solo tomó su estilo. |
| Ideación: explicación del mockup | El detalle de cada recomendación muestra qué pasa si no se hace nada, qué proceso del cliente afecta, cuánto costaría no actuar **frente a** cuánto cuesta ejecutarla hoy, y un apartado de riesgos mitigados. |
| Ideación: lista de ideas | Una calculadora que muestre el costo eventual de no aplicar ciertas recomendaciones. |
| Ideación: cierre | Falta definir la lógica de negocio. Debe ser «un estimado lo suficientemente bueno» para dar seguimiento, con un error que no sea ni muy alto ni muy bajo. |
| Definición del reto y hallazgos | Se pidió medir en dinero. Los incidentes atendidos fuera de horario afectan el GP (Gross Profit, margen bruto). El rango de fuga de 105,000 a 400,000 USD (dólares estadounidenses) no tiene método documentado. |
| Skills de propuestas (`radar-mp-propuestas/references/criterio.md`) | Cada propuesta ya trae prioridad, razón y frase de riesgo. Las razones forman categorías: fuera de soporte, falla recurrente, pérdida de datos, capacidad, vencimiento, etc. El criterio es provisional (PA-05). |

**Vacío principal:** ninguna fuente tiene cifras para calcular. Faltan el costo por hora de caída, la tarifa de horas fuera de horario, la probabilidad por tipo de hallazgo y el costo de ejecutar cada propuesta.

## 2. Decisiones de alcance (Iván Castillero, 2026-11-12)

| ID | Decisión |
|---|---|
| D-01 | **Qué calcula:** por propuesta, el costo esperado de no actuar frente al costo de actuar, expresado como rango (bajo y alto), no como cifra exacta. |
| D-02 | **Quién la usa y dónde:** el SDL (Service Delivery Lead, líder de entrega de servicio), como una pestaña del portal. |
| D-03 | **Flujo:** prototipo nuevo de gbm-proto en `proto/calculadora/`, con su propio brief, diseño, spec y aprobación. |
| D-04 | **Supuestos:** todavía no hay fuente. Se pidió proponer un camino con referencias del mercado (sección 4). Puede quedar para más adelante. |

**Tensión entre D-02 y D-03:** una pestaña del portal implica cambiar `prototipo/web/`, que está cerrado. Propuesta: el prototipo nuevo tiene su propia spec y aprobación, y en la construcción se agrega la pestaña sobre el código del v2 **solo con permiso explícito**, sin modificar las HU01 a HU03 ni sus pruebas. Pregunta abierta CA-01.

## 3. Modelo de cálculo propuesto

Horizonte: 12 meses. Todo con rango bajo-alto.

```text
Costo de no actuar (esperado) = P(evento en 12 meses) × Impacto por evento
Impacto por evento            = horas de caída × costo por hora de caída del cliente
                              + horas de atención fuera de horario × tarifa interna de GBM
                              + otros costos directos (multa contractual, reposición urgente)
Costo de actuar               = horas de ejecución × tarifa + equipo o licencia
Indicador para el SDL         = costo de no actuar ÷ costo de actuar
```

- Cada propuesta hereda los valores de su **categoría** (la razón de prioridad del criterio). El SDL puede ajustarlos en pantalla para ese caso.
- Los skills de Claude **no inventan cifras**: solo asignan la categoría y extraen hechos del documento, como cuántos incidentes previos hubo, cuánto duraron y qué equipos están afectados. La calculadora aplica la tabla de forma determinista. Así cada número tiene su origen.
- El impacto separa dos lecturas: el **costo para el cliente** (caída, que sirve para la conversación) y el **costo para GBM** (horas fuera de horario y GP). Esto responde a los dos dolores del contexto.
- Prioridad y costo son independientes: la calculadora **no** cambia el orden de la lista (eso es PA-05). Solo agrega información a cada propuesta.

Ejemplo ilustrativo con valores ficticios. Categoría «Producto fuera de soporte»: P de 10% a 30%; caída de 4 a 12 h a 500-1,500 USD/h; 6 a 16 h fuera de horario a 60 USD/h. Con eso, el costo de no actuar va de 236 a 5,688 USD. Si el costo de actuar es de 1,200 a 2,000 USD, el SDL ve un rango, no una sola cifra, y ese rango es honesto sobre la incertidumbre.

## 4. De dónde salen los supuestos: camino recomendado

### 4.1 Qué hace el mercado

| Referencia | Qué aporta | Qué tomar |
|---|---|---|
| [FAIR](https://www.techtarget.com/cybersecurity/tip/Using-the-FAIR-model-to-quantify-cyber-risk) (Factor Analysis of Information Risk), estándar para cuantificar riesgo | Riesgo = frecuencia del evento × magnitud de la pérdida. Cada dato de entrada es un rango, y la simulación Monte Carlo da un rango de pérdida anual ([pyfair](https://pyfair.readthedocs.io/)). | La estructura y el uso de rangos. Monte Carlo puede esperar: con rango bajo-alto alcanza para el prototipo. |
| [ScalePad Lifecycle Manager](https://www.scalepad.com/lifecycle-manager), herramienta para MSP (Managed Service Provider, proveedor de servicios administrados) | Avisa del fin de vida y de la garantía de los equipos del cliente, y los convierte en cotización y en un presupuesto de varios años ([protección de activos](https://www.scalepad.com/lifecycle-manager/it-asset-protection)). | El mismo uso que Radar MP: pasar del hallazgo a una cotización que el cliente aprueba. Es la referencia de producto más cercana. |
| Encuestas de costo de caída ([ITIC 2024](https://itic-corp.com/itic-2024-hourly-cost-of-downtime-part-2/)) | Más del 90% de las empresas medianas y grandes declara más de 300,000 USD por hora de caída. Son cifras autodeclaradas. | **Solo como referencia, no como valor por defecto.** Están muy por encima de lo que cabe esperar en clientes Value. El costo por hora sale de cada cliente. |

### 4.2 Fuentes por parámetro, en orden de preferencia

| Parámetro | Fuente recomendada | Respaldo mientras no exista |
|---|---|---|
| Probabilidad por categoría | Histórico de Control Desk: de los hallazgos de esa categoría que no se atendieron, cuántos terminaron en IN (incidente) en 12 meses. | Estimación de tres puntos (mínimo, más probable, máximo) por especialistas, validada por Álvaro Baudrit junto con PA-05. |
| Horas de caída y de atención | Duración de los IN de esa categoría en Control Desk, separando las horas fuera de horario. | Estimación de especialistas. |
| Tarifa interna fuera de horario | Finanzas o delivery (dato de GBM). | Valor provisional marcado como tal. |
| Costo por hora de caída del cliente | El SDL lo acuerda con el cliente una vez (el proceso afectado y lo que vale una hora). | Sin dato, se muestra solo el costo para GBM y la frase de riesgo, sin inventar el número del cliente. |
| Costo de actuar | Bolsa de horas, catálogo de servicios o cotización de preventa. | Horas estimadas por el especialista × tarifa. |

### 4.3 Fases sugeridas

1. **Ahora (prototipo):** tabla de supuestos por categoría con valores ficticios marcados «provisional», editable en pantalla. Sirve para validar si el SDL encuentra útil y creíble el rango. No hacen falta datos reales.
2. **Calibración:** Álvaro y Roberto reemplazan los valores con estimaciones de tres puntos de especialistas, en la misma sesión en que se cierra PA-05.
3. **Con datos:** probabilidades y duraciones calculadas del histórico de Control Desk. Depende del acceso técnico, que sigue siendo un vacío del contexto.
4. **V2 (portal del cliente):** mostrar el costo al cliente solo cuando los supuestos estén calibrados y aprobados.

## 5. Fuera de alcance

- Mostrar el costo al cliente (V2) y el agente en Teams (V3).
- Simulación Monte Carlo y curvas de pérdida.
- Datos reales de clientes o de Control Desk.
- Cambiar el criterio de prioridad (PA-05) o el orden de la lista.
- Modificar la spec, la matriz o las HU del v2.

## 6. Supuesto falsable (borrador para la etapa de inicio)

> Si el SDL ve, junto a cada propuesta de prioridad alta, el rango del costo de no actuar frente al costo de actuar, va a considerar ese rango creíble y lo usaría con el cliente en al menos 6 de cada 10 propuestas altas.

Se refina en `/gbm-proto:inicio`.

## 7. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| CA-01 | **Resuelto el 2026-11-12:** la pestaña se construye en una copia aparte del portal, dentro de la carpeta de proyecto `Radar MP Calculadora`. El v2 queda intacto. | Iván Castillero |
| CA-02 | Quién aprueba los valores de la tabla de supuestos (se propone hacerlo junto con PA-05). | Álvaro Baudrit, Roberto Chiclote |
| CA-03 | Tarifa interna de horas fuera de horario y moneda de cálculo. | Roberto Chiclote |
| CA-04 | Si el costo por hora de caída del cliente es dato GBM Confidencial y dónde se guarda. | Iván Castillero, con Seguridad |
| CA-05 | Si el histórico de Control Desk permite relacionar un hallazgo con un IN posterior (es la base de la fase 3). | Por definir |

## 8. Siguiente paso

Si este documento se aprueba, se inicia `/gbm-proto:inicio` en `proto/calculadora/` para escribir el brief del prototipo nuevo (supuesto falsable, un feature y de una a tres HU).
