# Cierre del prototipo: radar-mp-calculadora-costo

> **Unido al portal (2026-11-12).** Este documento era de la carpeta aparte `Radar MP Calculadora`. Desde el 2026-11-12 la calculadora es la feature F02 del prototipo Radar MP: un solo sitio (`http://localhost:5173/main/radar-mp`, pestaña «Costo de no actuar»), una sola especificación (`proto/03-spec.md`, sección 9) y una sola matriz (`proto/test-matrix.md`). Los identificadores llevan una C (D-C01, CA-C01, PA-C01, Q-C01, HU-C01) y el supuesto es ASM-02, para no chocar con los del portal. Donde dice «copia», «esta carpeta» o el puerto 5174, hoy aplica el portal en el 5173.

Versión 1 (2026-11-12). Contrato: brief y diseño versión 1, especificación 1.2 y matriz 1.1. La construcción se hizo con la spec 1.1 y la matriz 1.1, aprobadas por Iván Castillero el 2026-11-12 (spec `059a8b0998fb`, matriz `4c15b75bf089`). La spec 1.2 solo cambia la clasificación (C-H01); Iván Castillero la aprobó el 2026-11-12 (spec `e9e8a87f14f2`, matriz `4c15b75bf089`).

El prototipo no se promueve a QA (Quality Assurance, aseguramiento de calidad) ni a producción. La carpeta no es un repositorio git y no hay commits.

## 1. Resultado de la compuerta

| Paso | Qué se ejecutó | Resultado |
|---|---|---|
| 1. Verificador de estándares | `python3 ".../scripts/verify.py"` desde la raíz «Radar MP Calculadora» | Código de salida 0. 67 archivos revisados, 0 hallazgos (también después de las correcciones de la sección 2). |
| 2. Pruebas | `npm run test:ci` en `prototipo/web/` | 20 archivos, 182 pruebas, todas pasan: 81 del v2 (TC-F1-12 a TC-F1-48) y 101 de la calculadora (TC-F1-50 a TC-F1-91). TC-F1-91 corrió: compara con la carpeta del v2, que existe en este equipo. Quedan 4 avisos de React por la animación interna de antd 3 (`rc-animate`) al desmontar modales al final de una prueba; el v2 tiene el mismo aviso. |
| 2. Cobertura | **Omitido.** `@vitest/coverage-v8` no está instalado, igual que en el v2. Instalarlo requiere permiso. | Sin medir (D-T01). |
| 3. Dependencias: auditoría | `npm audit --audit-level=high` en `prototipo/web/` | 15 vulnerabilidades (2 críticas, 9 altas y 4 moderadas), las mismas del cierre del v2: `vitest` y `tinypool` (críticas, solo en desarrollo), `vite` y `antd` 3 con sus transitivas (altas). Todas se corrigen solo con versiones mayores que el Hub no usa. |
| 3. Dependencias: licencias | Comparación de `package.json` con el del v2 | Sin dependencias nuevas: la copia tiene exactamente las del v2. Directas: MIT. Las transitivas fuera de la lista son las ya anotadas en el v2 (D-T06). |
| 4. Revisión de seguridad independiente | Subagente revisor de solo lectura sobre `prototipo/web/src`, `vite.config.js`, `prototipo/.gitignore` y `proto/`, con la sección 9 de la guía | Ver sección 2. No aplica el OWASP Agentic Top 10, porque la calculadora no es un agente. |
| Verificación adicional | Fechas de modificación de `../Radar MP/prototipo/web` (sin `node_modules`) y TC-F1-91 | El v2 no cambió. Las pruebas copiadas solo difieren en lo que permite D-C13. |

**Desviaciones durante la construcción:**

- `npm ci` falló porque el `package-lock.json` del v2 no coincide con su `package.json` (`@types/react`). En lugar de `npm install`, que cambiaba el lock, se copió el `node_modules` del v2: los mismos paquetes con los que pasan sus pruebas.
- La matriz pasó a la versión 1.1 porque TC-F1-77 tenía un monto mal sumado (2,832 en lugar de 3,072). La spec 1.1 agrega al árbol `IndexCost.test.jsx`. Ambas se aprobaron de nuevo.

## 2. Hallazgos de la auditoría

El revisor no encontró nada bloqueante. Cada hallazgo se verificó contra el código o la guía antes de anotarlo.

| ID | Severidad | Hallazgo | Estado |
|---|---|---|---|
| C-H01 | Advertencia | **Clasificación.** El brief declara «GBM Confidencial», que según la sección 9.11 de la guía es el nivel más alto y va cifrado; si no lo está, es una desviación. El prototipo guarda `session.json` y exporta dos CSV en claro (la sección 9.13 dice «nada sensible en CSV sin cifrar»), y esa desviación no está declarada. Además, Q-C01 de la spec está al revés: pregunta si los costos «suben» la clasificación a GBM Sensitivo, cuando con la escala vigente montos e información de clientes son GBM Sensitivo, un nivel por debajo. Lo mismo arrastra el v2. | **Resuelto el 2026-11-12.** Iván Castillero fijó GBM Sensitivo. Cambian el brief (sección 8 y desviación de manejo de archivos en la sección 2), la spec 1.2 (D-C08, sección 6 y Q-C01) y los comentarios de `mock-store.js`, `vite.config.js` y `.gitignore`. Falta la confirmación de Seguridad (Q-C01). El brief del v2 tiene el mismo problema; queda fuera de este prototipo. |
| C-H02 | Mejora | Si fallaba el guardado desde el modal de motivo, el modal quedaba abierto con el campo vacío (CA-C17 pide que vuelva el valor anterior). | **Corregido.** `CostRatingSelect` cierra el modal en el error. Se agregó el caso a TC-F1-83. |
| C-H03 | Mejora | La sección del resumen dice «Todavía no ha calificado ninguna propuesta» si solo se calificaron propuestas medias o bajas, aunque el CSV sí las trae. | **Abierto (D-T06).** Hay que decidir en la spec si el vacío es «sin altas calificadas» y ajustar el texto. |
| C-H04 | Mejora | La tabla de `priorityReason` a categoría era un objeto literal: un texto como «constructor» resolvía a una clave heredada. No tenía efecto por la segunda comprobación, pero no por diseño. | **Corregido.** Ahora es un `Map` y la tabla de supuestos se consulta con `hasOwnProperty`. Se agregó el caso a TC-F1-59. |
| C-H05 | Mejora | `validateDataset` no limita la longitud de los textos ni la cantidad de propuestas (sección 9.5). React escapa el texto, así que no hay inyección; solo pantallas o CSV deformes. | **Abierto (D-T07).** Heredado del v2. |
| C-H06 | Mejora | `prop-types` se importa pero no está declarado en `package.json`; llega como transitiva (15.8.1). Heredado del v2. | **Abierto (D-T08).** D-C02 prohíbe agregar dependencias en el prototipo. |
| C-H07 | Mejora | `CostTab` comparaba los supuestos con `JSON.stringify`, sensible al orden de las claves; causaba un guardado de más (el service lo absorbía). | **Corregido.** Se compara par por par en el orden de `ASSUMPTION_KEYS`. |
| C-H08 | Mejora | El comentario de CORS en `vite.config.js` citaba Vite 5.4.11. | **Corregido.** La configuración `cors: false` no cambió. |

**El revisor confirmó sin problemas:** sin secretos ni nombres reales en el código; `getMe()` antes de cualquier otra llamada; sin `localStorage`, `sessionStorage` ni cookies; sin `eval`, `new Function` ni HTML sin escapar; CSV con fórmulas neutralizadas; supuestos validados en pantalla y en el service; mensajes de error sin detalle técnico y sin `console.*`; datos simulados aislados en el service; `session.json` fuera del build y bloqueado por `fs.deny` con el conjunto demo; contrato CA-C01 a CA-C20 cumplido en lo esencial.

## 3. Guion de validación (20 minutos)

> **Reemplazado el 2026-11-27** por el guion único de 30 minutos de `proto/04-cierre.md`, sección 3, que mide ASM-01 y ASM-02 en la misma sesión. Lo de abajo queda como histórico.

Sesión grabada en Teams con un SDL (Service Delivery Lead, líder de entrega de servicio), sobre las propuestas de prioridad alta de sus propios clientes. Quien facilita comparte su pantalla con la copia levantada en `http://localhost:5174/main/radar-mp?tab=costo`, con `VITE_RADAR_DATASET=session` y el `session.json` que generan los skills.

**Condiciones previas:**

- El `session.json` tiene al menos 10 propuestas altas entre todas las sesiones (`02-diseno.md`, sección 6). Con `demo.json` solo hay 3, así que la demostración no sirve para medir ASM-02.
- Si el `session.json` no trae `riskCategory`, la categoría se deduce de `priorityReason` (D-C06). Antes de la sesión se revisa que ninguna propuesta alta quede «Sin categoría».
- Si el cliente del SDL no tiene costo por hora de caída en el archivo, se acepta que la sesión muestre «Solo GBM» y que el SDL lo complete en el panel.
- El `session.json` revisado a mano para que no traiga datos personales (PA-09 de F01).

| Tiempo | Bloque | Qué se hace |
|---|---|---|
| 2 min | Contexto | «Los valores son de ejemplo y no están validados. Queremos saber si este enfoque te serviría, no si las cifras son exactas. Piensa en voz alta.» No se menciona el umbral de 6 de cada 10 ni que se mide si lo usaría con el cliente. Se explica que, con la tabla de ejemplo, casi todos los rangos «se cruzan». |
| 4 min | Tarea HU-C01 | «Abre Costo de no actuar, elige a tu cliente y deja solo las propuestas de prioridad alta. Cuéntame qué te dice cada rango.» Se observa si entiende el rango, el desglose cliente y GBM, y la etiqueta «provisional». |
| 4 min | Tarea HU-C02 | «Si algún rango no te cuadra, ajusta lo que creas que está mal.» Se anota qué supuesto toca primero y hacia dónde lo mueve; indica qué calibrar antes (PA-C01). |
| 4 min | Tarea HU-C03 | «Califica cada propuesta alta.» Quien facilita no ayuda salvo que se trabe más de 1 minuto. |
| 4 min | Preguntas abiertas | 1. ¿Dirías alguno de estos rangos frente al cliente? ¿Cuál y cómo? 2. ¿Qué dato necesitarías para confiar en la cifra? 3. ¿Te sirve separar el costo para el cliente del costo para GBM? 4. ¿El costo de actuar se parece a lo que cotizarías? |
| 2 min | Cierre | En Resumen de la sesión se exporta «Exportar calificaciones del costo», se agradece y se explica cuándo se borran la grabación y los archivos (Q-C02). |

**Qué observar para ASM-02** (definido antes de la sesión, umbrales del brief):

| Señal | Se toma de | Confirma | Refuta |
|---|---|---|---|
| Credibilidad y uso | CSV de la calculadora (`credible_would_use_percentage` de la fila `total`, sumando todas las sesiones) | 60% o más de las altas calificadas como «Creíble y lo usaría», con 10 o más altas calificadas | Menos de 40% |
| Condición de datos reales | Pregunta 2 y motivos del CSV | Pide afinar uno o dos supuestos | Dice que el rango solo le serviría con cifras reales de su cliente (refuta según el brief, sección 3) |
| Supuestos que no convencen | Columna `adjustments` del CSV y bloque HU-C02 | Ajustes acotados que no cambian la comparación | Ajusta casi todo en casi todas las propuestas |
| Uso con el cliente | Pregunta 1 | Nombra una propuesta concreta y cómo la diría | No usaría ninguno |

Entre 40% y 59% es zona gris: se revisan los ajustes y los motivos para saber qué supuestos no convencen antes de decidir.

## 4. Decisión

| Campo | Valor |
|---|---|
| Resultado | Pendiente: validado, refutado o no concluyente |
| Fecha | |
| SDL participantes (código seudónimo) | |
| Propuestas altas calificadas (total) | |
| «Creíble y lo usaría» (cantidad y porcentaje) | |
| Supuestos más ajustados | |
| ¿Algún SDL condicionó el uso a cifras reales? | |
| Evidencia | Grabaciones de Teams y CSV `radar-mp-costo-*.csv` de cada sesión |
| Observaciones | |
| Decide | |

## 5. Camino a MVP

**Se reutiliza:**

- `calculateCost`, `validateAssumptions` y sus pruebas por categoría, como especificación ejecutable del cálculo (sección 4.1 de la spec).
- El contrato de datos (`riskCategory`, `hourlyCost`, `costAssumptions`) y su validación, como base del contrato con los skills (PA-C04) y con la API.
- Los contratos del service y los endpoints de `radar-mp.endpoints.js` (sección 4.2), como punto de partida del SDD.
- Pantallas, textos y estados de `02-diseno.md`, y el CSV como formato de evidencia.

**Se rehace:**

- **Sitio:** dentro de GBM-HUB-Website, con apiClient, cifrado de transporte y `getMe()` real.
- **API:** en GBM-HUB-API, con la tabla de supuestos versionada en MySQL, con quién la aprobó (PA-C01), y los ajustes y calificaciones persistidos con historial.
- **Supuestos:** calibrados con estimaciones de especialistas y después con el histórico de Control Desk (fases 2 y 3 de `00-alcance.md`; PA-C05).
- **Costo por hora del cliente:** dato acordado con el cliente y guardado según la clasificación que defina Seguridad (PA-C03, Q-C01).

**Exige la cadena completa de la guía** (sección 2):

1. PDD firmado, con la clasificación PG-SDI-024 definitiva de tarifas internas y costos de clientes.
2. Catálogo de HU firmado.
3. SDD completo.
4. Modelado de amenazas si el MVP integra Control Desk o guarda costos de clientes.
5. Diseño de vistas firmado, work items en ADO (Azure DevOps), plan de desarrollo y matriz TDD (Test-Driven Development, desarrollo guiado por pruebas) firmada.

## 6. Deuda y puntos abiertos

**Deuda técnica del prototipo:**

| ID | Deuda |
|---|---|
| D-T01 | Cobertura sin medir (falta `@vitest/coverage-v8`). |
| D-T02 | Vulnerabilidades de `vite`, `vitest` y `antd` 3 que solo se cierran con versiones mayores; no aplican al MVP, que se construye en el Hub. |
| D-T03 | El `package-lock.json` heredado del v2 no coincide con su `package.json` (`@types/react`), así que `npm ci` falla. |
| D-T04 | 4 avisos de React en las pruebas por la animación interna de antd 3 al desmontar. |
| D-T05 | El filtro «Solo prioridad alta» sigue marcado al cambiar de cliente; no lo pide ni lo prohíbe la spec. |
| D-T06 | C-H03: mensaje vacío del resumen cuando solo hay calificaciones de propuestas medias o bajas. |
| D-T07 | C-H05: sin tope de longitud ni de cantidad en la validación de `session.json`. |
| D-T08 | C-H06: `prop-types` sin declarar en `package.json`. |

**Puntos abiertos vigentes:**

| ID | Punto | Responsable |
|---|---|---|
| PA-C01 | Quién aprueba los valores de la tabla de supuestos. | Álvaro Baudrit, Roberto Chiclote |
| PA-C02 | Tarifa interna de horas fuera de horario y moneda de cálculo. | Roberto Chiclote |
| PA-C03 | Dónde se guarda el costo por hora del cliente en el MVP. La clasificación quedó en GBM Sensitivo; falta que Seguridad la confirme (Q-C01). | Iván Castillero, con Seguridad |
| V2-C-H01 | El brief del v2 declara GBM Confidencial con el mismo problema que C-H01. | Iván Castillero |
| PA-C04 | Agregar `riskCategory` al `session.json` y a los skills; mientras tanto aplica D-C06. | Sesión de skills de Radar MP |
| PA-C05 | Si Control Desk permite relacionar un hallazgo con un incidente posterior. | No declarado |
| PA-C07 | Si «Otros costos directos» incluye multas que paga GBM. | Roberto Chiclote |
| PA-C08 | Se propone cerrarlo: la copia parte del v2.1, que ya no tiene Aviso por correo. | Iván Castillero |
| Q-C02 | Quién borra los CSV de la calculadora al cerrar las sesiones y con qué evidencia. | Iván Castillero |
