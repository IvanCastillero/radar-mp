# Brief del prototipo: radar-mp-lista-priorizada

Versión 3 (2026-11-12). La 3 une la calculadora del costo de no actuar (feature F02, ASM-02) a este prototipo; su brief es `proto/calculadora/01-brief.md`. Reemplaza a la versión 1 del 2026-11-09; los cambios están en la sección 10. La 2.1 retira la HU03 (vista previa del correo en el portal).

Fuentes: `contexto/contexto_del_proyecto.md`, minuta del 2026-09-22, «Quien es... v2», «Mapa de Empatia v2», el tablero de Miro del proyecto (marcos «Hallazgos», «Matriz de supuestos», «Solución unificada», «User Story Map: Radar GBM» y «SDL 11 Decisiones y próximos pasos») y la conversación con la persona responsable del 2026-11-12.

## 1. Ficha

| Campo | Valor |
|---|---|
| Nombre | `radar-mp-lista-priorizada` |
| Fecha | 2026-11-12 (versión 2) |
| Carril | Hub (aplicación web: API en Node y sitio en React) |
| Responsable | Iván Castillero, Innovation Studio |
| Duración | Una semana |

## 2. Desviación declarada

Este prototipo omite el PDD (Product Design Document, documento de diseño del producto) firmado que exige la sección 2 de la guía de desarrollo de GBM Digital, y con él el resto de la cadena previa al código (catálogo de HU firmado, SDD completo, diseño de vistas firmado).

- **Aprobó:** No declarado (PA-01).
- **Fecha de aprobación:** No declarado (PA-01).
- **Límite:** el prototipo no se promueve a QA (Quality Assurance, aseguramiento de calidad) ni a producción. Si se aprueba, un MVP (Minimum Viable Product, producto mínimo viable) posterior retoma la cadena completa, empezando por el PDD.

## 3. Supuesto ASM-01

> **Creemos que** si el SDL (Service Delivery Lead, líder de entrega de servicio) recibe en un portal una lista priorizada de propuestas por cliente, generada a partir de todos los informes de mantenimiento preventivo y bitácoras de IN (incidentes) y SR (Service Requests, solicitudes de servicio) a los que se tiene acceso, la reconoce como correcta y actúa sobre ella.
>
> **Lo sabremos cuando** los SDL, revisando en el portal las propuestas de sus clientes de muestra, confirmen que son correctas y elijan llevarlas al cliente o a comercial.

El supuesto junta dos dudas de la matriz de supuestos del Miro: que el histórico es aprovechable (S8 y S11) y que al SDL le sirve una lista priorizada para actuar (S1 y S5).

| Señal | Umbral propuesto (por confirmar en PA-04) |
|---|---|
| **Éxito: las propuestas son correctas** | El SDL marca como correctas al menos el 80% de las propuestas de sus clientes, y no echa en falta más del 20% de las que habría identificado por su cuenta. |
| **Éxito: la lista sirve para actuar** | Al menos 3 de los SDL de la prueba marcan, en cada cliente de muestra, una o más propuestas como «llevar al cliente» o «llevar a comercial», y dicen que el orden coincide en lo general con su propio criterio. |
| **Refutación** | Menos del 50% de las propuestas son correctas, o la mayoría de los SDL descarta la lista completa porque no agrega nada a lo que ya hace. |

## 4. Situación actual y propuesta

**AS-IS (situación actual).** Cada SDL cruza a mano informes PDF (Portable Document Format) en SharePoint y bitácoras en Control Desk. En Panamá son 12 clientes Value, con informes de unas 21 páginas y cerca de 1 hora al mes por cliente solo para consolidar. Los roles comerciales y de preventa le piden información unas 25 veces al mes. En la región, 5 de 5 SDL confirman que nadie consolida las recomendaciones: se leen solo las nuevas y las bitácoras de incidentes críticos, sin cruzar fuentes. Las que se convierten en acción dependen del empuje personal del SDL (en Panamá, 3 a 4 proyectos al mes).

**TO-BE (situación propuesta).**
1. Una tarea programada analiza en conjunto todas las fuentes de cada cliente (informes, bitácoras y lo que haya disponible) y genera propuestas priorizadas. Las propuestas no salen una por documento: cada una se apoya en una o más fuentes.
2. El SDL también puede pedir una búsqueda nueva desde el portal con el botón «Buscar propuestas».
3. Cuando hay propuestas nuevas, se publican en el portal y el SDL recibe un correo: «Mira lo nuevo que hay en tu cliente {cliente}», con un resumen y un enlace al portal. El correo no forma parte del portal ni del prototipo.
4. En el portal, el SDL revisa la lista y decide qué hacer con cada propuesta, y esa decisión queda registrada.

En el prototipo, la tarea programada no existe. Las propuestas se generan aparte, de forma semiautomática con skills de Claude, y se cargan al portal como datos (ver sección 6).

```mermaid
flowchart LR
    A[Informes de preventivo] --> C[Análisis conjunto de fuentes<br/>tarea programada en el MVP;<br/>skills de Claude en el prototipo]
    B[Bitácoras IN y SR] --> C
    S[Botón «Buscar propuestas»<br/>del SDL] -.-> C
    C --> D[Propuestas priorizadas<br/>por cliente]
    D --> E[Portal del SDL]
    D --> M[Correo «Mira lo nuevo que hay<br/>en tu cliente»]
    M -->|enlace| E
    E --> F{SDL revisa<br/>cada propuesta}
    F -->|Correcta| G[Llevar al cliente]
    F -->|Correcta| H[Llevar a comercial]
    F -->|Incorrecta o sin valor| I[Descartar con motivo]
    G --> J[(Registro de decisiones<br/>para medir ASM-01)]
    H --> J
    I --> J
```

## 5. Alcance

**F01. Portal de propuestas priorizadas por cliente**

### HU01 [Full Stack] Ver las propuestas priorizadas de un cliente

- **Yo como** SDL
- **Quiero** ver las propuestas de un cliente ordenadas por prioridad
- **Para** saber en menos de 5 minutos qué conviene llevar primero al cliente o a comercial

Criterios de aceptación:
1. La lista se ordena con un criterio visible en pantalla; el criterio exacto se define en PA-05.
2. Cada propuesta muestra su prioridad, la frase de riesgo de no actuar y las fuentes en que se apoya (tipo y número de documento).
3. La lista no tiene un tope de elementos: muestra todas las propuestas del cliente, en orden.
4. La pantalla carga en menos de 2 segundos con los datos de prueba.

### HU02 [Frontend] Clasificar una propuesta

- **Yo como** SDL
- **Quiero** marcar cada propuesta como «llevar al cliente», «llevar a comercial», «incorrecta» o «sin valor»
- **Para** que quede evidencia de qué parte de la lista es correcta y útil

Criterios de aceptación:
1. Cada propuesta admite una sola clasificación vigente, que el SDL puede cambiar.
2. «Incorrecta» y «sin valor» piden un motivo breve obligatorio.
3. Al cerrar la sesión de prueba se puede exportar un resumen por cliente con el porcentaje de propuestas correctas y el número de propuestas que se llevarían al cliente o a comercial (las señales de ASM-01).

## 6. Qué se simula

- **Generación de propuestas:** no hay tarea programada ni conexión a SharePoint o Control Desk. El portal carga un archivo de datos con las propuestas. Para las sesiones, ese archivo lo produce la persona responsable con skills de Claude, a partir de informes de varios meses y bitácoras que facilite el SDL de Panamá (trabajo aparte, fuera de este prototipo; PA-02 y PA-08). Para la demostración y las pruebas se usan propuestas ficticias.
- **Botón «Buscar propuestas»:** es un simulacro. Muestra que la búsqueda está en curso y luego que terminó, pero no analiza nada: el portal sigue mostrando el mismo archivo de datos.
- **Correo:** no se envía ni se muestra en el portal (HU03 retirada en la versión 2.1).
- **Clientes, contratos y personas:** en los datos de prueba, nombres ficticios. Ningún cliente, proveedor ni persona real aparece en el código.
- **Persistencia:** las clasificaciones del SDL viven solo durante la sesión; al final se exportan.
- **Autenticación y roles:** un solo rol (SDL) con usuario de prueba; sin integración con el directorio corporativo.

La API y la base de datos reales no hacen falta para validar ASM-01.

## 7. Fuera de alcance

Queda para un MVP, según el story map del Miro:

- Tarea programada de análisis por cliente y lectura directa de SharePoint y Control Desk.
- Búsqueda real disparada por el botón «Buscar propuestas».
- El correo «Mira lo nuevo que hay en tu cliente» (envío real, por correo o Teams) y la revisión con el líder de práctica.
- Estado del contrato y bolsa de horas, y priorización por rentabilidad.
- Portal del cliente con botones ejecutar, planificar o descartar (V2).
- Marcado del origen de SR y oportunidades en Control Desk, y medición del aumento del 10%.
- Calculadora del costo de no actuar y agente en Teams (V3).
- Generación automática del informe de preventivo (iniciativa separada).
- Los skills de Claude que generan las propuestas: se trabajan en otra sesión y no forman parte del código del prototipo.

## 8. Datos

| Campo | Valor |
|---|---|
| Clasificación PG-SDI-024 | **GBM Sensitivo** desde la versión 3, por la calculadora (costos por hora de clientes y montos; hallazgo C-H01 de su cierre). Antes, GBM Confidencial (infraestructura, versiones, hallazgos y propuestas de clientes). Pendiente de confirmar contra la sección 9.11 de la guía (Q-01 de la spec y H-01 del cierre). |
| Datos personales en el portal | **No** con los datos de prueba. Con los datos de las sesiones, las propuestas no deben llevar nombres ni correos de personas (PA-09). |
| Datos personales en las fuentes reales | Sí con los campos: nombres y correos de contactos del cliente y de ingenieros en bitácoras e informes. |
| Envío a servicios de IA | **Sí**, fuera del portal: los informes y bitácoras reales se procesan en la cuenta corporativa de Claude de GBM para generar las propuestas. Requiere confirmar con Seguridad que la política de GBM lo permite para este nivel de clasificación (PA-08). |

## 9. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-01 | Quién aprueba la desviación del PDD y en qué fecha. | Iván Castillero, con Roberto Chiclote |
| PA-02 | Qué clientes forman la muestra y qué informes (de varios meses) y bitácoras facilita el SDL de Panamá. | Roberto Chiclote, con el SDL de Panamá |
| PA-04 | Confirmar los umbrales de éxito y refutación de ASM-01. | Iván Castillero, con Roberto Chiclote |
| PA-05 | Criterio de prioridad y redacción de la frase de riesgo que deben seguir los skills. | Álvaro Baudrit |
| PA-06 | Qué SDL participan en las sesiones de prueba (al menos 3) y fechas. | Iván Castillero |
| PA-08 | Confirmar con Seguridad de GBM que se pueden procesar informes y bitácoras reales de clientes en la cuenta corporativa de Claude. | Iván Castillero |
| PA-09 | Regla para que los skills no copien nombres, correos ni datos personales en las propuestas. | Iván Castillero |

## 10. Cambios respecto a la versión 1

- **Retirada la HU01 anterior** (extractor por reglas): las propuestas ya no se extraen una por documento con reglas, sino que se generan analizando en conjunto las fuentes de cada cliente. El código del extractor queda en `prototipo/extractor/` como referencia, fuera de las pruebas del prototipo.
- **Nuevo:** botón «Buscar propuestas» (simulado) y la HU03 de vista previa del correo «Mira lo nuevo que hay en tu cliente».
- **Renumeradas:** la HU02 anterior pasa a HU01 y la HU03 anterior pasa a HU02. «Recomendación» se llama ahora «propuesta».
- **Datos:** se declara el envío a servicios de IA (Claude corporativo) fuera del portal.
- **Versión 2.1:** se retira la HU03 y la pestaña Aviso por correo. El correo queda como parte del MVP, fuera del portal; el aviso de «Buscar propuestas» ya no enlaza a él.
- **Cerrados por el cambio:** PA-03 (anonimización: los datos reales van a Claude corporativo, sujeto a PA-08) y PA-07 (lista de referencia del extractor). El «no echa en falta» de ASM-01 se mide con la pregunta al SDL en la sesión.
- **Versión 3:** se une la calculadora del costo de no actuar (F02, ASM-02, HU-C01 a HU-C03) en un solo prototipo y un solo enlace para las pruebas. Brief, diseño, maqueta y cierre de F02 en `proto/calculadora/`; especificación en la sección 9 de `03-spec.md`.
