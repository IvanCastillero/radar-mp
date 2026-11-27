# Cierre del prototipo: radar-mp-lista-priorizada

Versión 2 (2026-11-12). **Versión 3 del prototipo:** la calculadora (F02) se unió al portal; su cierre está en `proto/calculadora/04-cierre.md` y su guion de validación se corre en el mismo sitio, pestaña «Costo de no actuar». Las pruebas del sitio unido son 181, todas en verde; la spec y la matriz 3 necesitan una nueva aprobación. Reemplaza al cierre de la versión 1 del 2026-11-10. Contrato: brief, diseño, especificación y matriz en versión 2, aprobados por Iván Castillero el 2026-11-12.

**Actualización 2.1 (2026-11-12):** se retiró la pestaña Aviso por correo (HU03, CA-20 a CA-22, TC-F1-44 a TC-F1-46). El correo queda para el MVP, fuera del portal. Las pruebas del sitio pasan de 92 a 81, todas en verde. La especificación y la matriz 2.1 necesitan una nueva aprobación.

El prototipo no se promueve a QA (Quality Assurance, aseguramiento de calidad) ni a producción. No hay repositorio git ni commits.

## 1. Resultado de la compuerta

| Paso | Qué se ejecutó | Resultado |
|---|---|---|
| 1. Verificador de estándares | `python3 ".../scripts/verify.py"` desde la raíz «Radar MP» | Código de salida 0. 126 archivos revisados, 0 hallazgos. |
| 2. Pruebas | `npm run test:ci` en `prototipo/` (solo el portal; el extractor está retirado) | 12 archivos, 92 pruebas, todas pasan. Están cubiertos los casos activos TC-F1-12 a TC-F1-48. |
| 2. Cobertura | **Omitido.** No está instalado `@vitest/coverage-v8`. | Sin medir (D-T01). |
| 2. Build | `npm run build` en `prototipo/web` | Sin `session.json` termina bien y el build solo trae el conjunto demo. Con `session.json` presente, se detiene a propósito, que es la protección de D-04 y H-03. Hoy el archivo existe: es el ejemplo ficticio que dejó la sesión de skills. |
| 3. Dependencias: auditoría | `npm audit` en `prototipo/web`, antes y después de instalar los parches el 2026-11-12 | Antes: 14 vulnerabilidades (2 críticas, 9 altas y 3 moderadas). Con `vite` 5.4.21 y `vitest` 2.1.9 quedan cerradas las de CORS abierto y las formas de saltarse `fs.deny` del servidor de desarrollo. `npm audit` sigue contando 15 (2 críticas, 9 altas y 4 moderadas): las de antd 3 y avisos nuevos de `vite`, `vitest` y `tinypool` que solo se corrigen con versiones mayores (ver detalle). |
| 3. Dependencias: licencias | Sin dependencias nuevas desde la versión 1 | Directas: MIT. Transitivas fuera de la lista: MIT-0, CC-BY-4.0 y paquetes de antd 3 sin campo `license` (D-T06). |
| 4. Revisión de seguridad independiente | Subagente `proto-auditor`, solo lectura, sobre `prototipo/web`, `prototipo/` y `proto/` | 0 críticos, 1 alto, 3 medios, 5 bajos y 4 informativos. No aplica el OWASP Agentic Top 10, porque el portal no es un agente. |

Detalle de la auditoría de dependencias (altas y críticas):

| Paquete | Severidad | Corrección |
|---|---|---|
| `vitest` y `tinypool` | Crítica | Instalado el parche `vitest@2.1.9`. Lo que queda abierto: el servidor de la interfaz de Vitest, que no se usa (el proyecto solo corre `vitest run`); un caso de prototype pollution en `tinypool`, que exige controlar sus opciones; y la lectura de archivos vía `@vitest/mocker`. Solo afectan al equipo de desarrollo y se corrigen con Vitest 4 o 5, un cambio mayor que no se hace en el prototipo. |
| `vite` 5.4.11 a 5.4.21 | Alta (lo que queda) | Instalado `vite@5.4.21`. Cierra CVE-2025-24010 (CORS) y los saltos de `fs.deny` de V2-H01. Lo que sigue abierto es casi todo exclusivo de Windows (`launch-editor`), más dos avisos moderados y uno bajo del servidor de desarrollo. Se corrige con Vite 6.4.4 u 8, un cambio mayor que no se hace en el prototipo. |
| `esbuild` 0.21 | Moderada | Afecta al servidor propio de esbuild, que el prototipo no usa; el de Vite tiene `cors: false`. |
| `antd` 3.26 y transitivas (`draft-js`, `fbjs`, `node-fetch`...) | Alta | Solo con antd 6, un cambio mayor. Se mantiene por ser la versión del Hub (D-02). |

## 2. Hallazgos de la auditoría

| # | Severidad | Hallazgo | Estado |
|---|---|---|---|
| V2-H01 | Alta | Con Vite 5.4.11 el servidor de desarrollo responde con CORS (Cross-Origin Resource Sharing) abierto (CVE-2025-24010), y además tiene formas conocidas de saltarse `fs.deny`. Con `VITE_RADAR_DATASET=session`, una página externa abierta en el mismo navegador podría leer `session.json`. | **Corregido.** `vite.config.js` fija `server.cors: false`, y se comprobó que el servidor ya no devuelve cabeceras CORS. Con permiso de la persona responsable se instalaron `vite@5.4.21` y `vitest@2.1.9` el 2026-11-12; pasan las 92 pruebas y el build. |
| V2-H02 | Media | GBM Confidencial exige cifrado: `session.json` y los CSV quedan en claro, y no hay una desviación declarada. Según la sección 9.11 de la guía, la información de clientes es GBM Sensitivo. | Pendiente (Q-01, Q-02 y Q-03). Es una decisión de la persona responsable antes de la primera sesión con datos reales. |
| V2-H03 | Media | `validateDataset` no limita longitudes ni cantidades, no recorta ni normaliza el texto y no rechaza caracteres de control o bidireccionales. | Pendiente. Requiere ajustar la spec (sección 3.2) y aprobarla de nuevo. |
| V2-H04 | Media | Nada detecta correos o teléfonos en `session.json` (PA-09). | Pendiente. Propuesta: rechazarlos en la validación como defensa adicional. Requiere cambiar la spec. |
| V2-H05 | Baja | Las fechas se validan con `Date.parse`, que es permisivo («1» o «2026-99-99» pasan). | Pendiente; mismo cambio de spec que V2-H03. |
| V2-H06 | Baja | El CSV no neutraliza fórmulas precedidas de espacios ni de salto de línea. | Pendiente; se resuelve recortando en la validación (V2-H03) y ampliando `toCsvField`. |
| V2-H07 | Baja | Un `session.json` mal formado podría mostrar la ruta y un fragmento en la capa de error de desarrollo de Vite. | Pendiente. Propuesta: `server.hmr.overlay: false` en modo `session`, o validar el archivo antes de levantar el servidor. |
| V2-H08 | Baja | Hay enlaces armados con el `id` del cliente, que viene del archivo. No es explotable (el prefijo `?` es fijo y el valor va codificado), pero la frase de la spec «ningún href se arma con datos del archivo» no es exacta. | Pendiente; se cierra con la lista blanca de ids (V2-H03) y corrigiendo la redacción de la spec. |
| V2-H09 | Baja | Comentarios desactualizados en `.env.example` y `helpers.js`. | **Corregido.** |
| V2-H10 | Informativa | `vitest` 2.1.8 (CVE-2025-24964); React 16, antd 3 y moment en fin de vida. | Parche de `vitest` pendiente de permiso; el resto se mantiene por D-02. |
| V2-H11 | Informativa | `getMe()` carga el conjunto completo antes de resolver el rol. | Aceptable en el simulacro; en el MVP la API filtra por rol. |
| V2-H12 | Informativa | Sin cabecera CSP (Content Security Policy) en `index.html`. | Para el MVP; el portal solo corre en localhost. |
| V2-H13 | Informativa | El cierre del correo se omite si no hay fecha de búsqueda (el diseño no lo define), y el modal borra el motivo antes de saber si se guardó. | La parte del correo quedó sin efecto en la versión 2.1. Lo del modal sigue pendiente. |

**La auditoría confirmó sin problemas:**
- No hay secretos.
- `demo.json` es ficticio.
- No se usa almacenamiento del navegador, `console`, `eval` ni HTML sin escapar.
- Todos los textos de `session.json` se muestran como texto plano.
- `getMe()` se resuelve primero.
- `?tab=` pasa por una lista blanca.
- Los errores se muestran sin detalle técnico.
- El simulacro está aislado en el service.
- `session.json` queda fuera del build.
- El sitio ya no usa el extractor.
- El contrato (CA-06 a CA-22) coincide con el código.

## 3. Guion de validación (30 minutos)

Actualizado el 2026-11-27 para la versión 4: una sola pestaña, «Propuestas y costo», con dos preguntas por propuesta. Un solo guion mide ASM-01 (propuestas) y ASM-02 (costo). Reemplaza al guion anterior y al de `proto/calculadora/04-cierre.md`.

La sesión se graba en Teams con un SDL, sobre sus propios clientes. Quien facilita levanta el portal en su equipo con `VITE_RADAR_DATASET=session`, comparte la pantalla y le da el control al SDL. El `session.json` lo generan los skills, uno por SDL, solo con sus clientes.

**Condiciones previas:**
- PA-08 confirmado con Seguridad.
- Q-01 y Q-C01 decididos (clasificación y archivos sin cifrar).
- El `session.json` del SDL está validado y revisado a mano para que no traiga datos personales (PA-09).
- Ninguna propuesta alta queda «Sin categoría» (D-C06), y el cliente tiene costo por hora de caída o se acepta que el SDL lo complete en el panel.
- Para medir ASM-02 hacen falta 10 o más propuestas altas entre todas las sesiones. Con `demo.json` solo hay 3: sirve para ensayar, no para medir.
- Se recarga la página antes de empezar, para que no queden clasificaciones de otra sesión.
- En el navegador del portal no se abren otros sitios durante la sesión (V2-H01).

| Tiempo | Bloque | Qué se hace |
|---|---|---|
| 2 min | Contexto | «Queremos ver cómo trabajarías con lo que encontramos en los informes y bitácoras de tus clientes. Las cifras de costo son de ejemplo. No hay respuestas correctas; piensa en voz alta.» No se mencionan los umbrales ni que se mide si las llevaría al cliente. |
| 2 min | Correo (verbal) | «Imagina que te llega un correo que dice “Mira lo nuevo que hay en tu cliente”. ¿Qué harías?». Se observa si lo abriría y qué espera encontrar. |
| 3 min | Mis clientes | El SDL abre el portal en Mis clientes y entra a un cliente. Se observa qué cliente elige primero y por qué. |
| 8 min | «¿Qué harías?» (ASM-01) | «Revisa las propuestas de este cliente y decide qué harías con cada una.» El SDL clasifica solo. Quien facilita no ayuda salvo que se trabe más de 1 minuto. |
| 6 min | «¿El costo es creíble?» (ASM-02) | «Ahora mira solo las de prioridad alta. Cuéntame qué te dice el costo. Si algo no te cuadra, ajústalo. Luego califica si el costo es creíble.» Se anota qué supuesto toca primero y hacia dónde lo mueve. |
| 2 min | Buscar propuestas | «Pide una búsqueda nueva para este cliente.» Se observa si encuentra el botón y qué espera que pase. |
| 5 min | Preguntas abiertas | 1. ¿Faltó alguna propuesta que tú habrías puesto? 2. ¿Qué cambiarías del orden? 3. ¿Qué harías mañana con las que marcaste para el cliente o para comercial? 4. ¿Dirías alguno de estos costos frente al cliente? ¿Cuál y cómo? 5. ¿Qué dato necesitarías para confiar en la cifra? 6. ¿Cada cuánto te gustaría recibir el correo? |
| 2 min | Cierre | En «Resumen de la sesión» se descargan **los dos** archivos: «Exportar resumen» (ASM-01) y «Exportar calificaciones del costo» (ASM-02). Se agradece y se explica cuándo se borran la grabación y los archivos (Q-02, Q-C02). |

**Qué observar para ASM-01** (umbrales del brief, pendientes en PA-04):

| Señal | Se toma de | Confirma | Refuta |
|---|---|---|---|
| Propuestas correctas | CSV del resumen (`correct_percentage`) | 80% o más | Menos de 50% |
| Omisiones | Pregunta 1 | No echa en falta más del 20% de lo que habría propuesto | Nombra varias propuestas importantes que faltan |
| Acción | CSV del resumen (`to_client`, `to_sales`) y pregunta 3 | Al menos 1 por cliente, con un plan concreto | Todo «Sin valor» o nada nuevo |
| Orden | Pregunta 2 y lo que dice en voz alta | «En general coincide» | Reordena casi toda la lista |
| Aviso por correo (señal secundaria, no decide ASM-01) | Bloque del correo y pregunta 6 | Lo abriría y entraría al portal | Lo ignoraría o prefiere otro canal |

ASM-01 se confirma si al menos 3 SDL cumplen las señales de correctas, acción y orden. Se refuta si la mayoría cae en la columna «Refuta».

**Qué observar para ASM-02** (umbrales de `proto/calculadora/01-brief.md`):

| Señal | Se toma de | Confirma | Refuta |
|---|---|---|---|
| Credibilidad y uso | CSV de la calculadora (`credible_would_use_percentage` de la fila `total`, sumando todas las sesiones) | 60% o más de las altas calificadas «Creíble y lo usaría», con 10 o más altas calificadas | Menos de 40% |
| Condición de datos reales | Pregunta 5 y motivos del CSV | Pide afinar uno o dos supuestos | Dice que solo le serviría con cifras reales de su cliente |
| Supuestos que no convencen | Columna `adjustments` del CSV | Ajustes acotados | Ajusta casi todo en casi todas las propuestas |
| Uso con el cliente | Pregunta 4 | Nombra una propuesta concreta y cómo la diría | No usaría ninguno |

Entre 40% y 59% es zona gris: se revisan los ajustes y los motivos antes de decidir.

## 4. Decisión

| Campo | Valor |
|---|---|
| Resultado ASM-01 | Pendiente: validado, refutado o no concluyente |
| Resultado ASM-02 | Pendiente: validado, refutado o no concluyente |
| Fecha | |
| SDL participantes (código seudónimo) | |
| Evidencia | Grabaciones de Teams y CSV de cada sesión |
| Porcentaje de correctas por SDL | |
| Propuestas llevadas al cliente o a comercial por SDL | |
| Reacción al aviso por correo | |
| Altas calificadas «Creíble y lo usaría» (ASM-02, total) | |
| Supuestos más ajustados | |
| Observaciones | |
| Decide | |

## 5. Camino a MVP

**Se reutiliza:**
- El contrato del conjunto de datos (sección 3.2 de la spec) y su validación, como base del contrato entre la tarea programada y la API.
- Los contratos del service (sección 4) y los endpoints de `radar-mp.endpoints.js`, como punto de partida del SDD.
- Las pantallas, los estados, los textos y el estilo de `02-diseno.md`. El correo se diseña desde cero en el MVP (la vista previa se retiró en la versión 2.1).
- Los skills de Claude, como referencia del análisis y de los criterios para el componente de IA.
- La matriz de pruebas, como base de la matriz TDD (Test-Driven Development, desarrollo guiado por pruebas).

**Se rehace:**
- **Sitio:** dentro de GBM-HUB-Website, con apiClient, cifrado de transporte, `getMe()` real y ruta registrada.
- **API:** en GBM-HUB-API, con persistencia de propuestas y clasificaciones en MySQL, historial y auditoría.
- **Generación de propuestas:** una tarea programada (sección 4.8 de la guía) que lee SharePoint y Control Desk con una identidad de servicio propia y secretos en Key Vault, y llama al servicio de IA aprobado. El botón «Buscar propuestas» la encola de verdad (sección 4.9, colas).
- **Correo:** envío real con la plantilla MJML del Hub y la notificación en la campana del Hub (sección 2.1, notificaciones).

**Exige la cadena completa de la guía** (sección 2):
1. PDD firmado por el PO, el BP, el dueño del proceso, el desarrollador y Seguridad. Debe incluir:
   - la clasificación PG-SDI-024 definitiva;
   - las integraciones con SharePoint, Control Desk y el servicio de IA;
   - la pregunta excepcional sobre «envío a servicios de IA» de la sección 13 del PDD.
2. Catálogo de HU firmado.
3. SDD completo.
4. **Modelado de amenazas obligatorio** con AppSecEngine y firma de Seguridad: hay integraciones con privilegios sobre fuentes de clientes y envío de información de clientes a un servicio de IA.
5. Diseño de vistas firmado, work items en ADO (Azure DevOps), plan de desarrollo y matriz TDD firmada.

## 6. Deuda y puntos abiertos

**Deuda técnica del prototipo:**

| ID | Deuda |
|---|---|
| D-T01 | Cobertura sin medir (falta `@vitest/coverage-v8`). |
| D-T02 | Hecho el 2026-11-12: `vite` 5.4.21 y `vitest` 2.1.9. Quedan avisos que solo se cierran con versiones mayores (Vite 6.4.4 u 8, Vitest 4 o 5); no aplican al MVP, que se construye en el Hub. |
| D-T03 | V2-H03 a V2-H08 y V2-H13. Varios requieren ajustar la spec y aprobarla de nuevo. |
| D-T04 | `vite.config.js` define `global` como `globalThis` para antd 3; no aplica al Hub. |
| D-T05 | El aviso de cierre de página no se activa al volver al módulo sin recargar hasta la siguiente clasificación. |
| D-T06 | Licencias fuera de la lista en dependencias transitivas (MIT-0, CC-BY-4.0 y antd 3 sin campo `license`). |
| D-T07 | Textos menores: «1 propuestas nuevas» en singular, y fechas mostradas en UTC. |
| D-T08 | La maqueta `proto/maqueta/index.html` quedó en la versión 1. |

**Puntos abiertos vigentes:**

| ID | Punto | Responsable |
|---|---|---|
| PA-01 | Aprobación formal de la desviación del PDD. | Iván Castillero, con Roberto Chiclote |
| PA-02 | Clientes y documentos que facilita el SDL de Panamá. | Roberto Chiclote, con el SDL de Panamá |
| PA-04 | Umbrales de ASM-01. | Iván Castillero, con Roberto Chiclote |
| PA-05 | Criterio de prioridad y frases de riesgo para los skills. | Álvaro Baudrit |
| PA-06 | SDL participantes y fechas. | Iván Castillero |
| PA-08 | Permiso de Seguridad para procesar datos reales en Claude corporativo. | Iván Castillero |
| PA-09 | Regla de los skills contra datos personales y revisión manual de `session.json`. | Iván Castillero |
| PA-10 | Historial de clasificaciones. | Iván Castillero |
| Q-01 a Q-03 | Clasificación, borrado y cifrado del disco (V2-H02). | Iván Castillero |
