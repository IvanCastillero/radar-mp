# Diseño de vistas: radar-mp-lista-priorizada

Versión 4 (2026-11-14). La 4 une Propuestas y Costo de no actuar en una sola pestaña, «Propuestas y costo»; su diseño completo (columnas, costo, balance, panel y textos) es `proto/calculadora/02-diseno.md`, secciones 2 a 5. La 3 agregó la pestaña «Costo de no actuar» de la calculadora (F02). Brief de referencia: `proto/01-brief.md`, versión 2.1 (ASM-01, F01, HU01 y HU02). La 2.1 retira la pantalla Aviso por correo.

## 1. Fuente del diseño

- **Miro del proyecto** (marcos «User Story Map: Radar GBM», «Solución unificada» y «Frame 2»): flujo y piezas de la V1.
- **Mockup del portal mostrado en la reunión** (capturas entregadas el 2026-11-12): lenguaje visual (encabezado oscuro, tarjetas, colores por urgencia, indicadores arriba de la lista). Se toma el estilo, no el alcance: el mockup es el portal del cliente (V2).
- **Maqueta navegable de la versión 1:** `proto/maqueta/index.html`. Quedó desactualizada (todavía tiene la pestaña Extracción y no tiene el botón); la referencia vigente es el prototipo construido más este documento.

Diferencias con el Miro y el mockup (manda el brief):

| Fuente | Qué muestra | Qué hace el prototipo | Motivo |
|---|---|---|---|
| Miro | Top 3 por cliente | Lista completa, ordenada por prioridad | Decisión de la persona responsable. |
| Miro | Newsletter por correo | No se incluye en el portal | El correo es del MVP y no hace falta mostrarlo en el portal (decisión del 2026-11-12). |
| Mockup | El cliente decide Ejecutar, Planificar o Descartar | El SDL clasifica: llevar al cliente, llevar a comercial, incorrecta, sin valor | ASM-01 mide la reacción del SDL. |
| Mockup | Costo de no actuar, calculadora, seguimiento de avisos | No se incluyen | Son de la V2 y la V3. |
| Mockup | Naranja para urgencia media | Azul GBM | La guía limita la paleta a los tokens de la sección 5.9. |

## 2. Pantallas

Son las pestañas de una sola vista raíz (`Index.jsx`), con la pestaña activa en `?tab=` y el cliente en `?client=`.

| Pantalla | `?tab=` | HU | Qué muestra | Acciones |
|---|---|---|---|---|
| Mis clientes | `clientes` | HU01 | Clientes del SDL con número de propuestas, cuántas son de prioridad alta, cuántas son nuevas, cuántas faltan por clasificar y la fecha de la última búsqueda. | Ver propuestas de un cliente. |
| Propuestas y costo (versión 4) | `propuestas` (`costo` es alias) | HU01, HU02, HU-C01 a HU-C03 | La lista completa del cliente en 5 columnas: Propuesta (posición, prioridad y su razón, «Nueva», texto, riesgo y fuentes en texto pequeño), Si no se actúa, Si se actúa, Balance y Tu evaluación («¿Qué harías?» y «¿El costo es creíble?»). El criterio de prioridad se ve con un enlace. Sin indicadores de totales. Detalle en `proto/calculadora/02-diseno.md`. | Cambiar de cliente, «Buscar propuestas» (simulado), ver el criterio, clasificar cada propuesta («¿Qué harías?») con motivo cuando es «Incorrecta» o «Sin valor», calificar el costo, ajustar supuestos, ver la tabla de supuestos. |
| Resumen de la sesión | `resumen` | HU02 | Por cliente: clasificadas sobre el total, porcentaje de correctas, cuántas se llevarían al cliente y cuántas a comercial (señales de ASM-01). | Exportar resumen. |

**Flujo del botón «Buscar propuestas» (simulado):**
1. El SDL pulsa «Buscar propuestas» en la pantalla «Propuestas y costo».
2. El botón queda en estado de carga con el texto «Buscando propuestas...» durante unos 2 segundos.
3. Aparece un aviso de éxito con la cantidad de propuestas nuevas del cliente, y la fecha de la última búsqueda se actualiza. La vista se queda en «Propuestas y costo».

La lista no cambia, porque el botón no analiza nada (brief, sección 6).

## 3. Estados de cada pantalla

La vista raíz resuelve el rol con `getMe()` antes de cualquier otra llamada (sección 5.4 de la guía). Los estados aplican a las tres pestañas.

| Estado | Qué ve el usuario |
|---|---|
| Carga | `Spin` con el texto «Cargando información...». |
| Lista | El contenido normal de la pestaña. |
| Vacío | Mensaje propio de cada pestaña (ver sección 5). |
| Error | `Alert` de tipo error con `role="alert"` y botón «Reintentar», que repite la última carga. |
| Sin acceso | `NoAccessView`: «No tiene acceso a este módulo». No se monta ninguna pestaña ni se llama a otro endpoint. |

Estados internos:

- **Clasificar.** Mientras se guarda, el `Select` de esa fila queda deshabilitado. Si falla, aparece `notification.error` y vuelve el valor anterior.
- **Botón «Buscar propuestas».** Queda en `loading` mientras dura la búsqueda simulada. Si falla, aparece `notification.error` con el mensaje de error y el botón vuelve a estar disponible.

## 4. Componentes (Ant Design 3.26)

| Elemento | Componente | Notas |
|---|---|---|
| Vista raíz | `Tabs` con `TabPane` | `TAB_KEYS` y `STATUS` como constantes; la pestaña activa en `?tab=` con `history.push`. |
| Encabezado | `ModuleHeader` | Azul GBM con los logos de GBM e Innovation Studio en blanco (sección 8). |
| Tablas | `Table` | `rowKey="id"`, `columns`, `loading`, `pagination={{ pageSize: 10 }}`, `locale.emptyText` y `rowClassName` por prioridad. La paginación no recorta la lista. |
| Prioridad y «Nueva» | `Tag` | Clases `.radar-mp-tag--high`, `--medium`, `--low` y `--new` con tokens de marca. |
| Criterio | `Popover` sobre el enlace «Ver el criterio de prioridad» (versión 4) | Texto que viene del conjunto de datos. |
| Buscar propuestas | `Button` de tipo primary con `loading` e ícono de búsqueda | Aviso de resultado con `notification.success`, sin enlaces. |
| Clasificación por fila | `Select` | Cinco opciones (sección 5). |
| Motivo | `Modal` con `visible`, `confirmLoading` y `destroyOnClose`, más `Form.create({ name: "classificationReason" })` | Campo `reason` obligatorio, de 5 a 300 caracteres. |
| Avisos | `notification` | `error.apiMessage` o texto propio, nunca `error.message`. |
| Exportar | `Button` de tipo primary | Descarga por el service con `createObjectURL`; nunca `window.open`. |

## 5. Textos de interfaz

**Encabezado y pestañas**
- Título del módulo: «Radar de mantenimiento preventivo»
- Leyenda: «Propuestas de mantenimientos preventivos y bitácoras»
- Etiqueta: «Prototipo · datos de ejemplo»
- Pestañas: «Mis clientes», «Propuestas y costo», «Resumen de la sesión»

**Mis clientes**
- Título: «Mis clientes»
- Subtítulo: «Clientes con mantenimiento preventivo asignados a usted.»
- Columnas: «Cliente», «Segmento», «Propuestas», «Prioridad alta», «Nuevas», «Sin clasificar», «Última búsqueda», «Acción»
- Enlace: «Ver propuestas»
- Vacío: «Todavía no hay clientes con propuestas.»

**Propuestas y costo** (versión 4; las columnas, el costo y el balance están en `proto/calculadora/02-diseno.md`, sección 5)
- Título: «Propuestas para {cliente}»
- Subtítulo: «Ordenadas por prioridad. En cada una, diga qué haría y si el costo le parece creíble.»
- Enlace: «Ver el criterio de prioridad»
- Botón: «Buscar propuestas» (en carga: «Buscando propuestas...»). Se retiran los indicadores y «Volver a mis clientes».
- Pregunta de la clasificación: «¿Qué harías?»
- Texto junto al botón: «Última búsqueda: {fecha}»
- Aviso de búsqueda terminada: «Búsqueda terminada: {n} propuestas nuevas para {cliente}.»
- Error de búsqueda: «No se pudo completar la búsqueda. Intente de nuevo.»
- Columnas: «Propuesta», «Si no se actúa», «Si se actúa», «Balance», «Tu evaluación». Las fuentes van dentro de «Propuesta»: «Fuentes: {lista}».
- Etiqueta: «Nueva»
- Opciones de clasificación: «Sin clasificar», «Llevar al cliente», «Llevar a comercial», «Incorrecta», «Sin valor»
- Frase de riesgo: siempre empieza con «Si no se actúa, ...»
- Vacío: «Este cliente no tiene propuestas por ahora.»

**Modal de motivo**
- Título: «Marcar como «incorrecta»» o «Marcar como «sin valor»»
- Etiqueta: «Motivo»
- Ayuda: «Por ejemplo: ya se ejecutó, no aplica a este cliente, la propuesta no tiene sustento. No escriba nombres de clientes ni de personas.»
- Validación: «Escriba un motivo de al menos 5 caracteres.»
- Botones: «Cancelar», «Guardar»

**Resumen de la sesión**
- Subtítulo: «Señales de ASM-01 a partir de sus clasificaciones. Se exporta al cerrar la sesión de prueba.»
- Columnas: «Cliente», «Clasificadas», «Correctas», «Llevar al cliente», «Llevar a comercial»
- Nota: «Correctas = clasificadas que no se marcaron como «Incorrecta».»
- Botón: «Exportar resumen»
- Vacío: «Todavía no ha clasificado ninguna propuesta.»

**Avisos comunes**
- Éxito: «Clasificación guardada.»
- Error de carga: «No se pudo cargar la información. Intente de nuevo en unos minutos.» con botón «Reintentar»
- Error al guardar: «No se pudo guardar la clasificación. Intente de nuevo.»
- Sin acceso: «No tiene acceso a este módulo» y «Este módulo está disponible solo para el rol SDL. Si necesita acceso, solicítelo a su líder.»

## 6. Escenarios de demostración

Los escenarios se eligen con `?scenario=`: normal, carga, vacío, error y sin acceso. Los ve el equipo, no el SDL.

Guion para cada sesión con un SDL (unos 30 minutos), con las propuestas generadas para sus clientes:

1. **Contexto** (3 min): contarle que, en el MVP, un correo le avisaría de las propuestas nuevas de cada cliente. Preguntar si lo abriría y qué espera encontrar.
2. **Propuestas de un cliente** (15 min): abrir el portal en Mis clientes y entrar a un cliente («Propuestas y costo»). El SDL recorre la lista completa y contesta «¿Qué harías?» en cada propuesta, pensando en voz alta: si es correcta, si el orden coincide con su criterio y qué cambiaría. La pregunta del costo se trabaja con el guion de `proto/calculadora/02-diseno.md`, sección 6.
3. **Buscar propuestas** (2 min): pedirle que pida una búsqueda nueva y preguntar cuándo la usaría.
4. **Omisiones** (5 min): preguntar qué propuesta habría puesto él y no aparece.
5. **Resumen** (5 min): revisar el resumen y exportarlo como evidencia de ASM-01.

## 7. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-10 | Si se guarda el historial de cambios de clasificación o solo la última. El prototipo guarda solo la última. | Iván Castillero |

Siguen abiertos del brief: PA-01, PA-02, PA-04, PA-05, PA-06, PA-08 y PA-09.

## 8. Estilo visual

- **Encabezado:** azul GBM (degradado de `--gbm-blue` a `--gbm-dark-blue`) con el logo de GBM y el de Innovation Studio en blanco, y la etiqueta «Prototipo · datos de ejemplo». Los logos vienen de la carpeta LOGOS de OneDrive y se guardan en `prototipo/web/src/assets/logos/`.
- **Estructura:** pestañas como selector segmentado, tarjetas con sombra y títulos grandes.
- **Propuestas y costo:** borde de color por prioridad en cada fila y la frase de riesgo en un recuadro del tono de la prioridad. Sin indicadores de totales (versión 4).
- **Colores por urgencia:** alta en rojo de error, media en azul GBM y baja en verde menta.
