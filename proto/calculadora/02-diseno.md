# Diseño de vistas: radar-mp-calculadora-costo

> **Unido al portal (2026-11-12).** Este documento era de la carpeta aparte `Radar MP Calculadora`. Desde el 2026-11-12 la calculadora es la feature F02 del prototipo Radar MP: un solo sitio (`http://localhost:5173/main/radar-mp`, pestaña «Costo de no actuar»), una sola especificación (`proto/03-spec.md`, sección 9) y una sola matriz (`proto/test-matrix.md`). Los identificadores llevan una C (D-C01, CA-C01, PA-C01, Q-C01, HU-C01) y el supuesto es ASM-02, para no chocar con los del portal. Donde dice «copia», «esta carpeta» o el puerto 5174, hoy aplica el portal en el 5173.

Versión 4 (2026-11-30): sin desborde y sin la columna «Balance»; la proporción pérdida ÷ inversión queda solo en el panel, como dato neutro (sección 12 de la spec 5.4). Versión 3 (2026-11-30): textos para que la calculadora se entienda sola (sección 5; contrato en la sección 11 de la spec 5.3). Versión 2 (2026-11-14): pestaña unida «Propuestas y costo», valor central, balance, unidades y horas extra de GBM (secciones 2 a 5 y 7). Versión 1 (2026-11-12). Brief de referencia: `proto/01-brief.md` (ASM-02, F01, HU-C01 a HU-C03).

## 1. Fuente del diseño

- **Maqueta navegable:** `proto/maqueta/index.html`. Se abre con doble clic. Usa los datos ficticios del v2 y la tabla de supuestos de la sección 7, y calcula en vivo, así que sirve para la sesión con el SDL antes de construir.
- **Lenguaje visual:** el del portal v2 (`../Radar MP/proto/02-diseno.md`, sección 8): encabezado azul GBM, tarjetas, colores por prioridad y pestañas como selector segmentado.
- **Mockup de la reunión:** de él sale la idea de comparar «cuánto cuesta no actuar» con «cuánto cuesta ejecutarla hoy». Está pensado para el cliente (V2), pero aquí lo usa el SDL (manda el brief).

La maqueta es una referencia visual: no se copia al prototipo. En la copia del portal se reconstruye con antd 3.26 (Ant Design).

## 2. Pantallas

**Versión 2 (2026-11-14).** La calculadora ya no tiene pestaña propia: va dentro de «Propuestas y costo» (`?tab=propuestas`; `?tab=costo` abre la misma pestaña), que reemplaza a Propuestas y a Costo de no actuar (D-C15 de la spec). El diseño de la pestaña unida está aquí. Lo de F01 (búsqueda, clasificación, Mis clientes, Resumen) sigue en `proto/02-diseno.md`.

| Pantalla | `?tab=` | HU | Qué muestra | Acciones |
|---|---|---|---|---|
| Propuestas y costo | `propuestas` | HU01 y HU02 de F01, HU-C01 a HU-C03 | Título, «Buscar propuestas» con la última búsqueda, el enlace al criterio, el aviso de una línea, el costo por hora del cliente y una tabla de 5 columnas: Propuesta, Si no se actúa, Si se actúa, Balance y Tu evaluación (sección 5). | Cambiar de cliente, «Solo prioridad alta», «Buscar propuestas», ver el criterio, ver la tabla de supuestos, «Ajustar supuestos», contestar «¿Qué harías?» y «¿El costo es creíble?». |
| Ajustar supuestos (panel lateral) | `propuestas` con `?rec=` | HU-C02 | El resultado de la propuesta (si no se actúa, si se actúa, balance y la línea de GBM) y los nueve supuestos con su mínimo, su máximo y su unidad. Los valores ajustados se marcan. | Editar valores, «Restablecer valores de la tabla», «Cerrar». |
| Tabla de supuestos (modal) | `propuestas` | HU-C01 | Valores por categoría con su unidad y valores generales (tarifas), marcados como provisionales. Solo lectura. | «Cerrar». |
| Resumen de la sesión (sección) | `resumen` | HU-C03 | Sin cambios: altas calificadas, «Creíble y lo usaría» con su porcentaje (señal de ASM-02), las otras dos calificaciones y propuestas ajustadas. | «Exportar calificaciones del costo». |

**Flujo principal:**
1. El SDL entra desde «Ver propuestas» de Mis clientes, o elige un cliente en la pestaña; puede filtrar solo las propuestas de prioridad alta.
2. En cada fila lee la propuesta, cuánto le costaría al cliente no actuar y cuánto actuar, y el balance.
3. Contesta las dos preguntas: «¿Qué harías?» (llevar al cliente, a comercial, incorrecta o sin valor) y «¿El costo es creíble?».
4. Si un costo no le cuadra, usa «Ajustar supuestos», cambia valores y ve el resultado recalculado.
5. Al final revisa el resumen (las dos secciones) y lo exporta.

## 3. Estados de cada pantalla

Igual que el v2: la vista raíz resuelve el rol con `getMe()` antes de cualquier otra llamada (sección 5.4 de la guía).

| Estado | Qué ve el usuario |
|---|---|
| Carga | `Spin` con «Cargando información...». |
| Lista | El contenido normal. |
| Vacío | «Este cliente no tiene propuestas por ahora.» Si el filtro de prioridad alta deja la lista vacía: «Este cliente no tiene propuestas de prioridad alta.» |
| Error | `Alert` de tipo error con `role="alert"` y el botón «Reintentar». |
| Sin acceso | `NoAccessView`. No se monta ninguna pestaña. |

Estados internos de la fila:

- **Sin costo por hora del cliente:** «Si no se actúa» dice «Falta el costo por hora del cliente» y conserva la línea de GBM y «Ajustar supuestos»; «Balance» dice «Falta el costo por hora del cliente». En el panel el campo queda vacío; si el SDL lo completa, aparece el costo para el cliente y el campo se marca como ajustado.
- **Mejora (`improvement`):** «No aplica: es una mejora». Sin «Ajustar supuestos», «Si se actúa» y «Balance» vacíos, «¿El costo es creíble?» deshabilitado; «¿Qué harías?» habilitado.
- **Sin categoría:** «Sin categoría: no se puede calcular.», con las mismas restricciones de la mejora.
- **Valor no válido en el panel:** el mensaje aparece bajo el campo (`Form.Item` con `validateStatus="error"`); ese valor no se aplica y el resultado anterior se mantiene.
- **Guardando:** el selector que guarda queda deshabilitado; el otro sigue disponible. Si se cancela un modal de motivo, vuelve el valor anterior.

## 4. Componentes (Ant Design 3.26)

| Elemento | Componente | Notas |
|---|---|---|
| Pestaña | `TabPane` con la clave `propuestas` | `costo` se acepta como alias en `?tab=`. |
| Cliente | `Select` | El cliente va en `?client=`. |
| Filtro | `Checkbox` | «Solo prioridad alta». Desmarcado por defecto. |
| Criterio | `Popover` sobre un `Button` de tipo link | Texto del criterio que viene del service. |
| Aviso | Línea de texto con `Button` de tipo link | «Cifras de ejemplo, todavía no validadas.» y «Ver la tabla de supuestos». Sin `Alert`, para que ocupe una línea. |
| Lista | `Table` | `rowKey="id"`, `pagination={{ pageSize: 10, showTotal }}`, `locale.emptyText`, `rowClassName` por prioridad (clases del v2). Cinco columnas. |
| Costo | `CostCell` | Valor central con `formatApproxUsd`, «entre … y …» con `formatBetweenUsd` en texto pequeño, la línea de GBM y, en «Si no se actúa», la categoría y el enlace «Ajustar supuestos». |
| Balance | `BalanceTag`: `Tag` dentro de un `Tooltip` | El `Tag` lleva `tabIndex={0}` para abrir el `Tooltip` también con el teclado. Tonos: alto, neutro y bajo, con las clases del v2. |
| Ajustada | `Tag` | «Ajustada» en la fila y «Ajustado» en el campo. Color `--gbm-dark-blue`. |
| Tu evaluación | Dos `Select` apilados con su etiqueta | «¿Qué harías?» con `ClassificationSelect` de F01, y «¿El costo es creíble?» con `CostRatingSelect`. Cada etiqueta es un `label` asociado a su selector. |
| Panel de ajuste | `Drawer` (lateral derecho, 480 px) con `Form.create({ name: "costAssumptions" })` | `InputNumber` con `min={0}`; probabilidad con `max={100}`. Ayuda de una línea en «Horas extra de GBM» (`Form.Item` con `extra`). Recalcula en `onValuesChange`. |
| Tabla de supuestos | `Modal` con `visible` y `Table` de solo lectura | Unidad en cada celda. |
| Motivo | `Modal` con `Form.create({ name: "ratingReason" })` | Campo `reason` obligatorio, de 10 a 300 caracteres. |
| Cálculo | `calculateCost` en `helpers/radar-mp/calculate-cost.js` | Función pura: rango con mínimos y máximos, y valor central con el punto medio de cada supuesto. |

## 5. Textos de interfaz

**Pestaña:** «Propuestas y costo»

**Encabezado de la pestaña**
- Título: «Propuestas para {cliente}»
- Subtítulo: «Ordenadas por prioridad. En cada una, diga qué haría y si el costo le parece creíble.»
- Enlace del criterio: «Ver el criterio de prioridad» (abre el texto del criterio)
- Aviso: «Cifras de ejemplo, todavía no validadas.» Enlace: «Ver la tabla de supuestos».
- Filtro: «Solo prioridad alta»
- Línea del cliente: «Costo por hora de caída del cliente: {mín} – {máx} USD/h» o «Falta el costo por hora del cliente: se muestra solo el costo para GBM.»
- Paginación: «Total: {n}»

**Columnas** (versión 4): «Propuesta», «Pérdida esperada si no se actúa (12 meses)», «Inversión para actuar», «Tu evaluación». Anchos fijos: 280, 240, 200 y 220 px; la tabla se desplaza de lado si no caben.

**Propuesta**
- «#{posición}», prioridad y su razón, «Nueva», texto, frase de riesgo («Si no se actúa, ...») y «Fuentes: {lista}» en texto pequeño.

**Pérdida esperada si no se actúa (12 meses)** (versión 3)
- Lo que el cliente perdería en promedio en 12 meses si no hace nada: probabilidad de la falla × lo que costaría si ocurre.
- Valor: «≈ {central} USD»
- Desglose: «Probabilidad de que ocurra: {p} · Si ocurre: {impacto}» (sin costo por hora: solo «Probabilidad de que ocurra: {p}»)
- Rango: «Escenario bajo: {bajo} USD · alto: {alto} USD»
- Línea interna: «Para GBM: ≈ {monto} esperados en horas extra»
- Sin costo por hora: «Falta el costo por hora del cliente»
- «Categoría: {categoría} · provisional» · enlace «Ajustar supuestos» · etiqueta «Ajustada»
- Mejora: «No aplica: es una mejora». Sin categoría: «Sin categoría: no se puede calcular.»

**Inversión para actuar** (versión 3)
- Lo que cuesta hacer la propuesta: horas de trabajo por tarifa, más compras.
- Valor: «≈ {central} USD»; debajo: «Escenario bajo: {bajo} USD · alto: {alto} USD»

**Pérdida esperada ÷ inversión** (versión 4, solo en el panel «Ajustar supuestos»; reemplaza a «Balance»)
- Número con un decimal (por ejemplo «1.3») y debajo: «Por cada 1 USD de inversión, la pérdida esperada es de ≈ {N} USD. Si la falla ocurre, al cliente le costaría ≈ {C}. Es un dato para analizar, no una recomendación.»
- Sin costo por hora: «No se puede calcular: falta el costo por hora del cliente.» Con inversión en 0: «No se puede calcular: la inversión es 0.»
- Ninguna pantalla dice «No actuar cuesta más», «Actuar cuesta más» ni «Parecido». Nunca se muestra al cliente.

**Cómo leer esta tabla** (versión 3): enlace junto a «Ver la tabla de supuestos» que abre la guía de 7 puntos de la sección 11.3 de la spec.

**Tu evaluación**
- «¿Qué harías?»: «Sin clasificar», «Llevar al cliente», «Llevar a comercial», «Incorrecta», «Sin valor» (modal y textos de F01, `proto/02-diseno.md`).
- «¿El costo es creíble?»: «Sin calificar», «Creíble y lo usaría», «Creíble, pero no lo usaría», «No creíble».

**Ajustar supuestos**
- Título: «Ajustar supuestos»
- Resultado (versión 4, en una sola columna: nombre arriba y valor debajo): «Pérdida esperada si no se actúa (12 meses)», «Inversión para actuar» y «Pérdida esperada ÷ inversión», con el desglose y la línea de GBM, en los formatos de la fila
- Columnas: «Supuesto», «Mínimo», «Máximo»
- Campos (versión 3; cada uno con su ayuda de una línea, sección 11.3 de la spec): «Probabilidad de que ocurra la falla en 12 meses (%)», «Horas de caída (h)», «Costo por hora de caída del cliente (USD/h)», «Otros costos directos (USD)», «Horas extra de GBM (noches y fines de semana) (h)», «Tarifa de horas extra de GBM (USD/h)», «Horas para actuar (h)», «Tarifa de ejecución (USD/h)», «Equipo o licencia (USD)»
- Ayuda de horas extra: «Horas que el equipo de GBM trabajaría fuera de horario para atender la falla si ocurre. Es un costo que absorbe GBM y afecta su margen.»
- Errores: «Escriba el mínimo y el máximo.», «Los valores no pueden ser negativos.», «El mínimo no puede ser mayor que el máximo.», «La probabilidad debe estar entre 0 y 100%.»
- Botones: «Restablecer valores de la tabla», «Cerrar»
- Nota: «Los ajustes valen solo para esta propuesta y solo durante la sesión. Se incluyen en el resumen exportado.»

**Tabla de supuestos**
- Título: «Tabla de supuestos»
- Texto: «Valores por categoría de la propuesta (mínimo – máximo). Provisionales, con datos de ejemplo.»
- Valores generales: «Tarifa de horas extra de GBM: {mín} – {máx} USD/h. Tarifa de ejecución: {mín} – {máx} USD/h. Horizonte de 12 meses.»
- Columnas (versión 3): «Categoría», «Qué cubre», «Probabilidad de que ocurra la falla (12 meses)», «Horas de caída», «Otros costos directos», «Horas extra de GBM», «Horas para actuar», «Equipo o licencia». Cada celda con su unidad: «10 – 30 %», «4 – 12 h», «0 – 2,000 USD».
- Debajo de la tabla (versión 3): «Qué significa cada columna», con la ayuda de cada supuesto. La columna «Qué cubre» lleva la descripción de cada categoría (sección 11.3 de la spec).

**Calificación del costo**
- Modal: «Marcar como «No creíble»» o «Marcar como «Creíble, pero no lo usaría»»
- Etiqueta: «¿Qué no le convence del costo?»
- Ayuda: «Por ejemplo: la probabilidad es muy alta, el cliente no pagaría eso por hora, falta un costo. No escriba nombres de clientes ni de personas.»
- Validación: «Escriba un motivo de al menos 10 caracteres.»
- Botones: «Cancelar», «Guardar». Éxito: «Calificación guardada.»

**Resumen de la sesión (sección de la calculadora):** sin cambios.
- Título: «Calculadora del costo de no actuar»
- Subtítulo: «Señal de ASM-02: porcentaje de propuestas de prioridad alta calificadas «Creíble y lo usaría». Se confirma con 60% o más.»
- Columnas: «Cliente», «Altas calificadas», «Creíble y lo usaría», «Creíble, pero no lo usaría», «No creíble», «Propuestas ajustadas»
- Vacío: «Todavía no ha calificado ninguna propuesta.»

## 6. Escenarios de demostración

Los escenarios se eligen con `?scenario=`: normal, carga, vacío, error y sin acceso. En los datos de prueba, un cliente no tiene costo por hora de caída, para mostrar el aviso de HU-C01.

Guion de la sesión con un SDL (unos 30 minutos), con las propuestas de sus clientes:

1. **Contexto** (3 min): explicar que los valores son de ejemplo y que se busca saber si el enfoque le sirve, no si las cifras son exactas.
2. **Lectura** (10 min): con el filtro de prioridad alta, el SDL recorre cada propuesta pensando en voz alta. ¿Entiende el costo y el balance? ¿Lo diría frente al cliente? Contesta las dos preguntas de «Tu evaluación».
3. **Ajuste** (7 min): en las propuestas que no le convenzan, ajusta los supuestos que crea equivocados. Anotar cuáles toca primero: indica qué parámetro se debe calibrar antes.
4. **Calificación** (5 min): califica cada propuesta alta y da el motivo cuando corresponde.
5. **Cierre** (5 min): revisar el resumen, exportarlo y preguntar qué dato necesitaría para confiar en la cifra.

Para ASM-02 se necesitan al menos 10 propuestas altas entre todas las sesiones. Los datos de ejemplo solo tienen 5, así que las sesiones reales deben usar las propuestas generadas para los clientes de cada SDL.

## 7. Tabla de supuestos de ejemplo (provisional)

Son valores ficticios para la maqueta y para los datos de prueba. **No son cifras de GBM.** Los reemplaza la calibración (PA-C01 del brief).

Valores generales: tarifa de horas extra de GBM de 45 a 65 USD/h; tarifa de ejecución de 50 a 70 USD/h; horizonte de 12 meses. El costo por hora de caída es de cada cliente: en los datos de prueba, uno tiene 400 – 1,200, otro 300 – 900 y otro no tiene.

| Categoría (`riskCategory`) | Probabilidad % | Horas de caída (h) | Otros costos USD | Horas extra de GBM (h) | Horas para actuar (h) | Equipo o licencia USD |
|---|---|---|---|---|---|---|
| Producto fuera de soporte (`unsupported_product`) | 10 – 30 | 4 – 12 | 0 – 2,000 | 6 – 16 | 16 – 40 | 0 – 3,000 |
| Falla recurrente en bitácoras (`recurring_failure`) | 40 – 70 | 2 – 6 | 0 – 500 | 4 – 12 | 8 – 24 | 0 – 1,000 |
| Riesgo de pérdida de datos (`data_loss`) | 5 – 20 | 8 – 24 | 1,000 – 10,000 | 8 – 24 | 8 – 24 | 0 – 2,000 |
| Componente crítico sin redundancia (`no_redundancy`) | 10 – 25 | 4 – 16 | 0 – 3,000 | 6 – 16 | 8 – 16 | 1,000 – 5,000 |
| Hallazgo repetido sin atender (`repeated_finding`) | 20 – 40 | 2 – 8 | 0 – 500 | 4 – 10 | 4 – 16 | 0 – 500 |
| Capacidad al límite (`capacity_limit`) | 30 – 60 | 1 – 4 | 0 – 500 | 2 – 6 | 4 – 12 | 0 – 2,000 |
| Vencimiento próximo (`upcoming_expiration`) | 50 – 90 | 1 – 8 | 0 – 1,000 | 2 – 8 | 2 – 6 | 500 – 3,000 |
| Pendiente abierto en bitácora (`open_ticket`) | 10 – 30 | 0 – 2 | 0 | 1 – 4 | 2 – 8 | 0 |
| Hallazgo confirmado por incidente (`confirmed_by_incident`) | 30 – 50 | 2 – 6 | 0 – 500 | 2 – 8 | 4 – 12 | 0 – 500 |
| Otro hallazgo del preventivo (`pm_finding`) | 5 – 20 | 0 – 4 | 0 – 500 | 1 – 4 | 2 – 8 | 0 – 500 |
| Mejora sugerida (`improvement`) | 0 – 5 | 0 – 1 | 0 | 0 – 2 | 2 – 8 | 0 |

Detalle del cálculo (versión 2; el contrato está en la sección C4.1 de la spec):

```text
costo para el cliente = P × (horas de caída × costo por hora del cliente + otros costos directos)
costo para GBM        = P × (horas extra de GBM × tarifa de horas extra)       # aparte, no se suma
costo de actuar       = horas para actuar × tarifa de ejecución + equipo o licencia
rango                 = todos los mínimos y todos los máximos
valor central         = el mismo cálculo con el punto medio de cada supuesto
balance               = valor central del cliente ÷ valor central de actuar:
                        ≥ 1.25 «No actuar cuesta ≈N veces más»; de 0.8 a 1.25 «Parecido»; < 0.8 «Actuar cuesta más»
```

Ejemplo: un producto fuera de soporte, con un cliente de 400 – 1,200 USD/h, da «≈ 1,500 USD» (entre 160 y 4,920) si no se actúa y «≈ 3,200 USD» (entre 800 y 5,800) si se actúa: «Actuar cuesta más» (cociente 0.47). Para GBM, ≈ 120 USD en horas extra.

## 8. Cambios a los datos de prueba (solo en la copia)

- `recommendations[].riskCategory`: una de las claves de la sección 7. En los datos de ejemplo se asigna a partir de `priorityReason`. Las dos razones de mejora («Mejora repetida sin atender» y «Mejora sugerida») van a `improvement`.
- `clients[].hourlyCost`: `[min, max]` o `null`.
- `costAssumptions`: un objeto con `globals` y `categories`, igual que la sección 7.
- El validador de datos de la copia acepta estos campos. El del v2 no se toca.

## 9. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-C07 | Si «Otros costos directos» incluye las multas contractuales que paga GBM. En ese caso, esa parte va al costo para GBM y no al del cliente. | Roberto Chiclote |
| PA-C08 | Si se deja la pestaña Aviso por correo en la copia o se oculta para enfocar la sesión. Por ahora se deja como en el v2. | Iván Castillero |

Siguen abiertos del brief: PA-C01 a PA-C05. PA-C06 quedó resuelto con la carpeta de proyecto propia.
