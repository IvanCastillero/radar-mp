# Especificación del prototipo: radar-mp-lista-priorizada

Versión 4 (2026-11-14). Reemplaza a la versión 3 aprobada el 2026-11-12; los cambios están en la sección 8. La 2.1 retira la HU03 y la pestaña Aviso por correo. La 3 une la calculadora del costo de no actuar (feature F02) al portal en un solo prototipo: su especificación es la sección 9. La 4 une las pestañas Propuestas y Costo de no actuar en una sola, «Propuestas y costo», y cambia cómo se muestra y se compara el costo (decisiones D-C15 a D-C22).

Insumos: `proto/01-brief.md` versión 2.1 (ASM-01, F01, HU01 y HU02) y `proto/02-diseno.md` versión 2 (pantallas, estados y textos). Módulo: `radar-mp`. Prefijo de clases CSS: `radar-mp-`.

Los identificadores en código siguen usando `recommendation` (por ejemplo `getRecommendations`, campo `recommendations`). La interfaz dice «propuesta». Así se evita renombrar el contrato de datos que producirán los skills.

## 1. Ficha y decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-01 | El código vive en `prototipo/web`, en la raíz de «Radar MP». No se usa un clon del Hub. El sitio replica la estructura de carpetas del Hub. | No hay un clon de GBM-HUB-Website en este equipo y el prototipo no se promueve a QA. |
| D-02 | React 16.14, Ant Design 3.26, React Router 5 y moment 2, empaquetado con Vite 5. Pruebas con Vitest 2, jsdom y Testing Library 12. `vite.config.js` define `global` como `globalThis` para antd 3. | Mismas librerías que el Hub (sección 3 de la guía). React 16.14 por el JSX automático de Vite; el MVP no lo hereda. |
| D-03 | Datos simulados. No hay API ni base de datos. El service del módulo (`radar-mp.service.js`) es el único que sabe que los datos vienen de un archivo JSON. | En el MVP solo cambia el service. |
| D-04 | Las propuestas las genera la persona responsable fuera del prototipo, con skills de Claude, y las entrega como `session.json` con la forma de la sección 3.2. El prototipo no contiene esos skills. | Brief versión 2, secciones 6 y 7. |
| D-05 | El extractor por reglas (`prototipo/extractor/`) queda retirado: no se borra, pero sale del `test:ci` de `prototipo/` y el sitio deja de tener la pestaña Extracción. | Brief versión 2, sección 10. |
| D-06 | Las clasificaciones del SDL y la fecha de la última búsqueda viven solo en la memoria del navegador durante la sesión. Al terminar se exporta un CSV. No se usa `localStorage`, `sessionStorage` ni cookies. | GBM Confidencial; no se deja nada en el almacenamiento del navegador. |
| D-07 | El escenario de demostración (normal, carga, vacío, error, sin acceso) se elige con `?scenario=`. Lo lee solo la capa de datos simulados. | Sin selector visible para el SDL. |
| D-08 | La prueba de extremo a extremo (`e2e`) se hace con Vitest y Testing Library sobre la vista raíz con el enrutador, sin navegador real. | No hay que instalar navegadores. |
| D-09 | Instalar dependencias requiere el permiso de la persona responsable. | Instrucción del plugin y de la guía. |
| D-10 | El botón «Buscar propuestas» es un simulacro: espera 2 segundos, actualiza en memoria la fecha de la última búsqueda del cliente y devuelve cuántas propuestas nuevas tiene ese cliente en el conjunto de datos. No cambia la lista. | Brief versión 2, sección 6. |
| D-11 | El correo no se envía ni se muestra en el portal: la pestaña Aviso por correo, `NotificationTab`, `EmailPreview` y `getNotificationPreview` quedan retirados (versión 2.1). | Decisión de Iván Castillero, 2026-11-12. |
| D-12 | El conjunto de datos se valida al cargarlo (sección 3.3), porque `session.json` lo produce un proceso externo. | Guía 9.5 y hallazgo H-08 del cierre de la versión 1. |

**Cómo se levanta:**

```bash
cd "/Users/ivanmanuel/Radar MP/prototipo/web" && npm run dev
```

Con las propuestas de una sesión, después de copiar el archivo de los skills a `prototipo/web/src/api/mocks/radar-mp/fixtures/session.json`:

```bash
cd "/Users/ivanmanuel/Radar MP/prototipo/web" && VITE_RADAR_DATASET=session npm run dev
```

El sitio queda en `http://localhost:5173/main/radar-mp`. Pruebas: `npm run test:ci` en `prototipo/` (solo el sitio).

## 2. Árbol de archivos

Desde la versión 4, `RecommendationsTab.jsx` sale del proyecto: lo reemplaza `ProposalsTab.jsx` (sección C2). Lo demás queda como están, salvo lo que se indica:

```text
prototipo/
  package.json                       # test:ci solo de web (cambia)
  .gitignore
  extractor/                         # retirado (D-05); sin cambios
  web/
    vite.config.js, vitest.setup.js, index.html, .env.example
    src/index.jsx, src/App.jsx
    src/assets/logos/gbm-logo-white.png, innovation-studio-logo-black.png
    src/views/radar-mp/Index.jsx                 # pestañas clientes, propuestas, resumen (cambia)
    src/views/radar-mp/ClientsTab.jsx            # columnas Nuevas y Última búsqueda (cambia)
    src/views/radar-mp/RecommendationsTab.jsx    # botón Buscar propuestas y etiqueta Nueva (cambia)
    src/views/radar-mp/SummaryTab.jsx
    src/views/radar-mp/ExtractionTab.jsx         # se elimina, con su prueba
    src/views/radar-mp/radar-mp.css, helpers.js, use-load-state.js
    src/views/radar-mp/__tests__/*.test.jsx
    src/components/radar-mp/ModuleHeader.jsx
    src/components/radar-mp/LoadError.jsx
    src/components/radar-mp/recommendations/PriorityTag.jsx, ClassificationSelect.jsx, ReasonModal.jsx
    src/components/radar-mp/recommendations/SearchProposalsButton.jsx   # nuevo
    src/components/radar-mp/__tests__/*.test.jsx
    src/components/Shared/NoAccessView.jsx
    src/api/endpoints/radar-mp.endpoints.js      # agrega searchProposals; quita getExtractionReport (cambia)
    src/api/services/radar-mp.service.js         # cambia (sección 4)
    src/api/services/__tests__/radar-mp.service.test.js
    src/api/mocks/radar-mp/mock-store.js         # validación del conjunto y última búsqueda (cambia)
    src/api/mocks/radar-mp/validate-dataset.js   # nuevo
    src/api/mocks/radar-mp/fixtures/demo.json    # nueva forma (sección 3.2)
    src/api/mocks/radar-mp/fixtures/session.json # de los skills; fuera de git y del build
```

## 3. Datos

### 3.1 Origen

- **Pruebas y demostración:** `demo.json`, ficticio, en git.
- **Sesiones con SDL:** `session.json`, producido por los skills de Claude fuera del prototipo. Está fuera de git (`.gitignore`) y fuera del build: `vite.config.js` hace fallar `build` si el archivo existe y, con el conjunto demo, el servidor de desarrollo no lo entrega.

### 3.2 Forma del conjunto de datos

Es el contrato con los skills: lo que produzcan debe tener esta forma.

```json
{
  "generatedAt": "2026-11-12T15:00:00.000Z",
  "criterion": "Alta: ... Media: ... Baja: ...",
  "sdl": { "displayName": "SDL de prueba" },
  "clients": [
    { "id": "c1", "name": "Cliente Alfa", "segment": "Value", "lastSearchAt": "2026-11-04T13:00:00.000Z" }
  ],
  "recommendations": [
    {
      "id": "r01", "clientId": "c1", "priority": "high",
      "priorityReason": "Producto fuera de soporte",
      "text": "Actualizar el sistema operativo ...",
      "risk": "Si no se actúa, ...",
      "isNew": true,
      "sources": [{ "type": "MP", "reference": "MP-A-2026-09", "date": "2026-09-15" }]
    }
  ]
}
```

| Campo | Regla |
|---|---|
| `generatedAt`, `lastSearchAt` | Fecha ISO 8601. `lastSearchAt` puede ser `null`. |
| `criterion` | Texto no vacío; se muestra tal cual. |
| `sdl.displayName` | Texto no vacío. El portal no lo muestra desde la versión 2.1; se conserva en el contrato para el correo del MVP. |
| `clients[].id` y `recommendations[].id` | Texto no vacío y único dentro de su lista. |
| `clientId` | Debe existir en `clients`. |
| `priority` | `high`, `medium` o `low`. |
| `text`, `risk`, `priorityReason` | Texto no vacío. `risk` empieza con «Si no se actúa, ». |
| `isNew` | Booleano. |
| `sources` | Lista con al menos una fuente; `type` en `MP`, `IN` o `SR`; `reference` no vacía; `date` fecha `aaaa-mm-dd` o `null`. |

Campos adicionales se ignoran. `demo.json` tiene los tres clientes y las diez propuestas actuales, con `isNew: true` en 6 de ellas (3 de Cliente Alfa, 2 de Cliente Beta y 1 de Cliente Gamma), `lastSearchAt` por cliente y `sdl.displayName` igual a «SDL de prueba».

### 3.3 Validación al cargar

`validate-dataset.js` exporta `validateDataset(dataset)`. Devuelve el conjunto si cumple la tabla de la sección 3.2 y, si no, lanza un error que el service convierte en `ServiceError` 500 con `apiMessage` «El archivo de propuestas no tiene el formato esperado.». El detalle del campo que falla va solo en `error.details`; no se muestra en pantalla ni se escribe en consola.

### 3.4 Escenarios y estado en memoria

- `mock-store.js` carga `demo` o `session` según `VITE_RADAR_DATASET`. Solo enlaza `session.json` cuando se pide.
- Lee `?scenario=` una vez al cargar: `normal`, `loading`, `empty`, `error` o `denied`.
- Latencia simulada de 300 ms en lecturas y escrituras, y de 2000 ms en la búsqueda simulada. Las dos se pueden inyectar en las pruebas.
- En memoria guarda las clasificaciones (`Map`) y la fecha de la última búsqueda por cliente, que reemplaza la del archivo.

## 4. Contratos del service (`src/api/services/radar-mp.service.js`)

Todas las funciones son asíncronas. Un error es un `ServiceError` con `status` y `apiMessage` en español. La vista nunca muestra `error.message`.

| Función | Entrada | Salida | Errores |
|---|---|---|---|
| `getMe()` | ninguna | `{ displayName, role }`; `role` es `"SDL"` o `null` | 500 |
| `getClients()` | ninguna | `[{ id, name, segment, recommendationCount, highPriorityCount, newCount, pendingCount, lastSearchAt }]`, ordenada por nombre | 500 |
| `getRecommendations(clientId)` | `clientId` | `{ criterion, lastSearchAt, recommendations: [{ id, position, priority, priorityReason, text, risk, isNew, sources, classification, reason }] }`. Orden: prioridad, luego más fuentes, luego `id`. Sin tope. | 404 «El cliente no existe.»; 500 |
| `searchProposals(clientId)` | `clientId` | `{ clientId, clientName, searchedAt, newCount }`. Simulacro (D-10): actualiza `lastSearchAt` en memoria. | 404 «El cliente no existe.»; 500 «No se pudo completar la búsqueda. Intente de nuevo.» (también en el escenario `error`) |
| `saveClassification(id, { classification, reason })` | Sin cambios respecto a la versión 1 | La propuesta actualizada | 400 y 404 como en la versión 1 |
| `getSessionSummary()` | Sin cambios | Sin cambios | 500 |
| `exportSessionSummary()` | Sin cambios. CSV con encabezado `row_type,client,recommendation_id,position,priority,classification,reason,classified,total,correct_percentage,to_client,to_sales`, campos entre comillas, apóstrofo ante `=`, `+`, `-`, `@`, tabulador o retorno de carro. | `{ fileName, blob }` | 500 |

Se elimina `getExtractionReport()`.

Endpoints del MVP (`radar-mp.endpoints.js`, el prototipo no los llama):
- `searchProposals: (encryptedClientId) => \`${BASE}/clients/${encryptedClientId}/proposal-searches\``

## 5. Criterios de aceptación

Se conservan los identificadores de la versión 1 para no romper la trazabilidad con las pruebas. CA-01 a CA-05 quedan retirados con la HU01 anterior.

### HU01 [Full Stack] Ver las propuestas priorizadas de un cliente

- **CA-06** `Index.jsx` llama a `getMe()` antes que a cualquier otra función. Con `role: null` muestra `NoAccessView` y no llama a ninguna otra función.
- **CA-07** Mis clientes (`?tab=clientes`, por defecto) muestra una `Table` con las columnas de `02-diseno.md`, incluidas «Nuevas» y «Última búsqueda» (fecha `aaaa-mm-dd` o «Sin búsquedas»), y el enlace «Ver propuestas», que lleva a `?tab=propuestas&client=<id>` (la pestaña «Propuestas y costo» desde la versión 4).
- **CA-08** (versión 4) La pestaña «Propuestas y costo» (`ProposalsTab`, sección 9, CA-C02 y CA-C03) muestra, en la columna «Propuesta» de cada fila: posición, `PriorityTag` y razón, etiqueta «Nueva» cuando `isNew`, texto, frase de riesgo y fuentes en texto pequeño. Los indicadores de total y por prioridad se retiran. El criterio ya no va en un `Alert`: se ve con el enlace «Ver el criterio de prioridad», que abre un `Popover` con el texto que viene del service. Los textos se muestran como texto plano.
- **CA-09** La lista no tiene tope: con 23 propuestas, la tabla informa 23 en total y las reparte en páginas de 10.
- **CA-10** Con `demo.json` y la latencia de 300 ms, las filas aparecen en menos de 2 segundos.
- **CA-11** Cada pestaña maneja carga, vacío, error con «Reintentar» y sin acceso, con los textos de `02-diseno.md`.
- **CA-12** La pestaña activa se refleja en `?tab=` con `history.push`; «Atrás» vuelve a la pestaña anterior. Desde la versión 4 las claves son `clientes`, `propuestas` y `resumen`. `costo` (la clave de la versión 3) abre la misma pestaña que `propuestas`, sin reescribir la URL, para que no se rompan los enlaces ya compartidos. Una clave desconocida, incluidas `extraccion` y `aviso`, abre Mis clientes.
- **CA-18** «Buscar propuestas» (`SearchProposalsButton`) llama a `searchProposals(clientId)`, queda en `loading` con «Buscando propuestas...» hasta que responde y luego:
  - muestra `notification.success` con «Búsqueda terminada: {n} propuestas nuevas para {cliente}.», sin enlaces, y la vista se queda en «Propuestas y costo»;
  - actualiza «Última búsqueda: {fecha}» sin recargar la lista.
  - Si falla, muestra `notification.error` con `apiMessage` y el botón vuelve a estar disponible.
- **CA-19** Un conjunto de datos que no cumple la sección 3.2 hace que las lecturas rechacen con 500 y el mensaje «El archivo de propuestas no tiene el formato esperado.»; la vista muestra el estado de error.

### HU02 [Frontend] Clasificar una propuesta

- **CA-13 a CA-17** Sin cambios respecto a la versión 1 (clasificación inmediata, modal de motivo con su texto de ayuda actualizado en `02-diseno.md`, guardado con selector deshabilitado y reversión ante error, aviso `beforeunload`, resumen y exportación CSV).

### HU03 (retirada en la versión 2.1)

- **CA-20 a CA-22** Retirados junto con la pestaña Aviso por correo (D-11).

## 6. Seguridad

- **Clasificación PG-SDI-024:** GBM Confidencial (brief, sección 8; Q-01 sigue abierta).
- **Envío a servicios de IA:** ocurre fuera del prototipo, cuando la persona responsable procesa informes y bitácoras reales en Claude corporativo para generar `session.json` (PA-08). El portal no llama a ningún servicio de IA ni a otro servicio externo.
- **Datos personales:** no en `demo.json`. En `session.json` no deben venir nombres ni correos de personas (PA-09); el portal no lo puede verificar.
- **Qué sale del navegador:** nada. El botón de búsqueda no llama a nada. Lo único que sale es el CSV descargado.
- **Entrada externa:** `session.json` se valida al cargarlo (CA-19) y sus textos se muestran como texto plano. Ningún `href` se arma con datos del archivo: los enlaces usan `buildSearch` con el `id` del cliente.
- **Correcciones del cierre de la versión 1 que se conservan:** sin fuente externa (H-02), `session.json` fuera del build (H-03), `.gitignore` ampliado (H-04), CSV con tabulador y retorno de carro neutralizados (H-05) y liberación diferida de la URL de descarga (H-11).

```mermaid
flowchart LR
    subgraph Z1[Zona 1: fuentes de GBM]
        S1[Informes en SharePoint]
        S2[Bitácoras en Control Desk]
    end
    subgraph Z2[Zona 2: Claude corporativo de GBM, fuera del prototipo]
        K[Skills de generación de propuestas]
    end
    subgraph Z3[Zona 3: equipo de quien facilita]
        J[session.json]
        W[Portal en localhost]
        B[Navegador: clasificaciones en memoria]
        C[CSV exportado]
    end
    S1 -->|el SDL facilita copias| K
    S2 -->|el SDL facilita copias| K
    K --> J --> W --> B --> C
```

| ID | Pregunta | Responsable |
|---|---|---|
| Q-01 | Clasificación definitiva (GBM Confidencial o GBM Sensitivo según la sección 9.11 de la guía) y cifrado en reposo de `session.json` y los CSV. | Iván Castillero |
| Q-02 | Quién borra `session.json`, los documentos facilitados y los CSV al cerrar la semana, y con qué evidencia. | Iván Castillero |
| Q-03 | FileVault activo en el equipo de las sesiones. | Iván Castillero |

## 7. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-08 | Permiso de Seguridad para procesar datos reales en Claude corporativo. | Iván Castillero |
| PA-09 | Regla de los skills para no copiar datos personales en las propuestas. | Iván Castillero |
| PA-10 | Historial de clasificaciones: el prototipo guarda solo la última. | Iván Castillero |

Siguen abiertos del brief: PA-01, PA-02, PA-04, PA-05 y PA-06.

## 8. Cambios respecto a la versión 1

- **Retirados:** HU01 (extractor), CA-01 a CA-05, `getExtractionReport` y la pestaña Extracción. El extractor queda en `prototipo/extractor/` sin uso (D-05).
- **Nuevos:** D-10, D-11 y D-12; `searchProposals` y `getNotificationPreview`; `validate-dataset.js`; CA-18 a CA-22.
- **Versión 2.1:** retirados la HU03, CA-20 a CA-22, `getNotificationPreview`, `NotificationTab`, `EmailPreview` y el enlace «Ver el aviso por correo» del aviso de búsqueda; D-11 y CA-12 cambian.
- **Cambiados:**
  - La forma del conjunto de datos: sin `documents`, con `sdl`, `lastSearchAt` e `isNew`.
  - `getClients` y `getRecommendations` agregan `newCount`, `lastSearchAt` e `isNew`.
  - La pestaña `recomendaciones` pasa a `propuestas`.
  - Los textos de interfaz pasan de «recomendación» a «propuesta».
- **Versión 3:** se une la calculadora del costo de no actuar (F02, sección 9). La clasificación sube a GBM Sensitivo para todo el prototipo (D-C08). Pestañas: `clientes`, `propuestas`, `costo` y `resumen`.
- **Versión 4 (2026-11-14, pedido de Iván Castillero):**
  - Propuestas y Costo de no actuar se unen en «Propuestas y costo» (`propuestas`; `costo` queda como alias). Pestañas: `clientes`, `propuestas` y `resumen`.
  - Cada fila lleva dos preguntas: «¿Qué harías?» (la clasificación de F01, ASM-01) y «¿El costo es creíble?» (la calificación de F02, ASM-02).
  - La lista se queda en 5 columnas. Se retiran los indicadores de total y por prioridad, y el criterio pasa a un enlace.
  - El costo se muestra como valor central con su rango en texto pequeño. El costo para el cliente y el de GBM se separan, y la «Comparación» de rangos se reemplaza por un «Balance» con el cociente de valores centrales.
  - Las mejoras no se calculan, las horas fuera de horario pasan a llamarse «Horas extra de GBM» y todos los números llevan su unidad.
  - CA-08, CA-12, CA-18 y la sección 9 cambian. Los detalles están en D-C15 a D-C22.

## 9. Feature F02: calculadora del costo de no actuar

En esta sección, «el v2» es la parte F01 del portal (secciones 1 a 8).

Origen: especificación 1.2 de `radar-mp-calculadora-costo` (aprobada por Iván Castillero el 2026-11-12), unida al portal el 2026-11-12. Brief, diseño, maqueta y cierre de la calculadora: `proto/calculadora/`. Alcance: `proto/calculadora/00-alcance.md`. Las referencias a `01-brief.md`, `02-diseno.md` y `04-cierre.md` de esta parte son los de `proto/calculadora/`.

Módulo: `radar-mp` (el mismo del portal). Prefijo de clases CSS: `radar-mp-cost-`. La interfaz dice «propuesta»; el código sigue usando `recommendation`, como en el v2.

### C1. Ficha y decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-C01 | El código vive en `prototipo/web/` del portal Radar MP. Se construyó como copia en la carpeta `Radar MP Calculadora` y el 2026-11-12 se unió al portal para tener un solo prototipo y un solo enlace. Esa carpeta queda como histórico. | Decisión de Iván Castillero, 2026-11-12. |
| D-C02 | Mismas librerías y versiones del v2: React 16.14, antd 3.26.20, React Router 5, moment 2, Vite 5 y Vitest 2 con jsdom y Testing Library 12. No se agrega ninguna dependencia. | Guía, secciones C3 y 8. |
| D-C03 | Datos simulados, sin API ni base de datos. Todas las funciones nuevas van en `radar-mp.service.js`, que sigue siendo el único archivo que sabe que los datos son ficticios. | En el MVP solo cambia el service. |
| D-C04 | El cálculo es una función pura, `calculateCost(assumptions)`, en `src/helpers/radar-mp/calculate-cost.js`. La usan el service (para la lista) y el panel de ajuste (para recalcular sin esperar al service). La validación de los supuestos, `validateAssumptions`, vive en el mismo archivo y la usan el panel y el service. | Una sola fuente del cálculo y de las reglas (HU-C01, criterio 2; HU-C02, criterio 2). |
| D-C05 | La tabla de supuestos provisional (sección 7 de `02-diseno.md`) vive en `demo.json`, campo `costAssumptions`. Si un `session.json` no la trae, el service usa la de `demo.json`. | Una sola copia de la tabla; los skills todavía no la producen. |
| D-C06 | `riskCategory` es opcional en el conjunto de datos. Si falta, el service la deduce de `priorityReason` con la tabla de la sección C3.3. Si tampoco se puede deducir, la propuesta se muestra «Sin categoría» y no se calcula ni se califica. Nunca se asigna una categoría por defecto. | PA-C04: los `session.json` de los skills aún no traen la categoría, y las sesiones reales usan esos archivos (`02-diseno.md`, sección C6). |
| D-C07 | `clients[].hourlyCost` es opcional; si falta, vale `null` («Falta el costo por hora del cliente»). | HU-C01, criterio 4. |
| D-C08 | Ajustes y calificaciones viven solo en la memoria del navegador (`Map` en `mock-store.js`), como las clasificaciones del v2. No se usa `localStorage`, `sessionStorage` ni cookies. | GBM Sensitivo; HU-C02, criterio 4. |
| D-C09 | El resumen y el CSV del v2 no cambian. La calculadora agrega una sección propia en «Resumen de la sesión» con su propio botón, «Exportar calificaciones del costo», que descarga un CSV aparte (sección C4.2). | El encabezado del CSV del v2 es un contrato con su análisis (TC-F1-17). Dos botones con el mismo texto «Exportar resumen» confundirían al SDL. Se aparta del texto de `02-diseno.md` y se declara aquí. |
| D-C10 | El panel de ajuste recalcula en pantalla con cada cambio válido (`onValuesChange`) y guarda en el service al pulsar «Cerrar», con los últimos valores válidos. | Recalcular en menos de 1 segundo sin depender de la latencia simulada (HU-C02, criterio 1). |
| D-C11 | Montos: se calcula `Math.round(probabilidad × impacto / 100)` para el costo del cliente y el de GBM, en ese orden de operaciones; el total es la suma de los dos ya redondeados. El costo de actuar es entero por construcción. | Resultado reproducible «al dólar» (HU-C01, criterio 2). |
| D-C12 | Un solo sitio en el puerto 5173, el del portal. | Un solo enlace para las pruebas (2026-11-12). |
| D-C13 | Las pruebas de F01 (TC-F1-12 a TC-F1-48) se conservan. Solo cambian la lista de pestañas esperada en `Index.test.jsx` y los `vi.mock` del service, que agregan las funciones nuevas. Los casos de la calculadora empiezan en TC-F1-50. | Detectar regresiones del portal. |
| D-C14 | La prueba de extremo a extremo se hace con Vitest y Testing Library sobre la vista raíz con el enrutador, como en el v2 (D-08 de F01). | No hay que instalar navegadores. |
| D-C15 | **Una sola pestaña.** «Propuestas y costo» (`ProposalsTab.jsx`, clave `propuestas`) reemplaza a las pestañas Propuestas y Costo de no actuar. `?tab=costo` abre la misma pestaña. `RecommendationsTab.jsx`, `CostTab.jsx`, `CostRangeCell.jsx` y `ComparisonTag.jsx`, con sus pruebas, salen del proyecto: se mueven al scratchpad de la sesión que construye, no se borran. | Pedido de Iván Castillero (2026-11-14): el SDL evalúa cada propuesta en una sola lectura, con menos ruido. |
| D-C16 | **Valor central.** La cifra principal de cada costo es el **valor central**: el mismo cálculo hecho con el punto medio de cada supuesto. Es el valor esperado cuando cada supuesto puede tomar cualquier valor de su rango, de forma independiente. El rango (todos los mínimos y todos los máximos) se muestra en texto pequeño. **A confirmar por Iván Castillero al aprobar:** la sesión que coordina propuso usar el punto medio del rango, (bajo + alto) / 2. Se aparta de esa propuesta porque multiplicar extremos infla la mitad del rango: en r01 daría 2,540 USD, cuando el valor central es 1,480 USD. | El rango llega a ser de 28 veces y es el número que más ruido mete. Un valor central que exagera haría perder credibilidad a ASM-02. |
| D-C17 | **Perspectivas separadas.** El balance compara el costo para el cliente si no se actúa con el costo de actuar, que también paga el cliente. El costo para GBM (horas extra) se muestra aparte, como línea interna, y no se suma. `noActionCost` sale del resultado de `calculateCost`. | Antes «no actuar» sumaba cliente y GBM, y «actuar» era solo del cliente: la comparación mezclaba dos bolsillos. |
| D-C18 | **Balance.** Cociente = valor central del costo para el cliente ÷ valor central del costo de actuar. Con 1.25 o más, «No actuar cuesta ≈N veces más». Desde 0.8 y por debajo de 1.25, «Parecido». Por debajo de 0.8, «Actuar cuesta más». Sin costo por hora, «Falta el costo por hora del cliente». La forma de cálculo va en un `Tooltip`. | Con la comparación de rangos, 10 de las 11 categorías daban «Los rangos se cruzan» y casi nunca informaba nada. |
| D-C19 | **Mejoras sin cálculo.** Las categorías de `NOT_CALCULATED_CATEGORIES` (hoy solo `improvement`) no se calculan: la fila dice «No aplica: es una mejora», sin «Ajustar supuestos» y con «¿El costo es creíble?» deshabilitado. «¿Qué harías?» sí se puede contestar. | Una mejora no tiene un evento de falla que costear. Su costo esperado (≈ 10 USD) confunde más de lo que aporta. |
| D-C20 | **Redondeo de presentación.** `formatApproxUsd` muestra los valores centrales con dos cifras significativas desde 100 (1,480 → «≈ 1,500 USD») y exactos por debajo de 100. Los rangos, el CSV y el cociente usan los valores enteros de `calculateCost`, sin ese redondeo. | Un «≈ 1,480» sugiere una precisión que la tabla provisional no tiene. |
| D-C21 | **Nombres y unidades.** En pantalla, «horas fuera de horario» pasa a ser «Horas extra de GBM (noches y fines de semana)», con una ayuda de una línea. La tarifa pasa a ser «Tarifa de horas extra de GBM». Todos los números llevan su unidad (USD, h, % o USD/h). Las claves de datos (`offHoursHours`, `offHoursRate`) no cambian. | Iván no entendió el término. Las claves son contrato con los datos y con los skills. |
| D-C22 | **Categorías.** Se mantienen las 11 de la versión 3. La propuesta de consolidarlas en 6 está en `proto/calculadora/05-propuesta-categorias.md` y **no se implementa** sin aprobación, porque toca el criterio de los skills y PA-05 de F01 (Álvaro Baudrit). | Las categorías se pisan entre sí, pero cambiarlas es una decisión de negocio. |

**Cómo se levanta:**

```bash
cd "/Users/ivanmanuel/Radar MP/prototipo/web" && npm run dev
```

El sitio queda en `http://localhost:5173/main/radar-mp?tab=propuestas`. Pruebas:

```bash
cd "/Users/ivanmanuel/Radar MP/prototipo/web" && npm run test:ci
```

Con las propuestas de una sesión real se usa `VITE_RADAR_DATASET=session`, igual que en el v2, copiando el archivo a `prototipo/web/src/api/mocks/radar-mp/fixtures/session.json` (fuera de git y del build).

### C2. Árbol de archivos

Todo lo demás queda como en F01.

**Versión 4** (prevalece sobre el árbol de la versión 3 que sigue):

```text
prototipo/web/src/
  views/radar-mp/ProposalsTab.jsx                    # nuevo: une Propuestas y Costo (D-C15)
  views/radar-mp/__tests__/ProposalsTab.test.jsx     # nuevo
  views/radar-mp/Index.jsx                           # tres pestañas y alias costo (cambia)
  views/radar-mp/helpers.js                          # TAB_TITLES, TEXTS.proposals y TEXTS.cost (cambia)
  views/radar-mp/radar-mp.css                        # clases de la pestaña unida (cambia)
  components/radar-mp/cost/CostCell.jsx              # nuevo: valor central, «entre … y …», línea de GBM
  components/radar-mp/cost/BalanceTag.jsx            # nuevo: balance con Tooltip
  components/radar-mp/cost/AssumptionsTableModal.jsx # unidades (cambia)
  components/radar-mp/cost/CostAssumptionsDrawer.jsx # unidades, horas extra, resultado nuevo (cambia)
  helpers/radar-mp/calculate-cost.js                 # valor central, balance, formatos (cambia)
  api/services/radar-mp.service.js                   # notApplicable, CSV versión 4 (cambia)
  # Salen del proyecto (al scratchpad, D-C15), con sus pruebas:
  views/radar-mp/RecommendationsTab.jsx, views/radar-mp/CostTab.jsx
  components/radar-mp/cost/CostRangeCell.jsx, components/radar-mp/cost/ComparisonTag.jsx
```

Árbol de la versión 3:

```text
prototipo/
  web/                                               # portal F01 (D-C01)
    vite.config.js                                   # comentario de clasificación GBM Sensitivo (cambia)
    src/helpers/radar-mp/calculate-cost.js           # nuevo: calculateCost, validateAssumptions, compareRanges, formatUsd, formatUsdRange, constantes
    src/helpers/radar-mp/__tests__/calculate-cost.test.js   # nuevo
    src/views/radar-mp/Index.jsx                     # pestaña costo, sección del resumen, beforeunload (cambia)
    src/views/radar-mp/CostTab.jsx                   # nuevo
    src/views/radar-mp/CostSummarySection.jsx        # nuevo
    src/views/radar-mp/helpers.js                    # TAB_KEYS.COST, TAB_TITLES, TEXTS.cost, buildSearch con rec (cambia)
    src/views/radar-mp/radar-mp.css                  # clases radar-mp-cost-* (cambia)
    src/views/radar-mp/__tests__/CostTab.test.jsx                # nuevo
    src/views/radar-mp/__tests__/CostSummarySection.test.jsx     # nuevo
    src/views/radar-mp/__tests__/radar-mp-cost.e2e.test.jsx      # nuevo
    src/views/radar-mp/__tests__/IndexCost.test.jsx              # nuevo: TC-F1-68 y TC-F1-86 sobre la vista raíz
    src/views/radar-mp/__tests__/Index.test.jsx      # lista de pestañas y mocks (cambia, D-C13)
    src/components/radar-mp/cost/CostRangeCell.jsx           # nuevo: total, «Cliente:», «GBM:», «Solo GBM»
    src/components/radar-mp/cost/ComparisonTag.jsx           # nuevo
    src/components/radar-mp/cost/CostAssumptionsDrawer.jsx   # nuevo: Drawer + Form.create({ name: "costAssumptions" })
    src/components/radar-mp/cost/AssumptionsTableModal.jsx   # nuevo
    src/components/radar-mp/cost/CostRatingSelect.jsx        # nuevo
    src/components/radar-mp/cost/RatingReasonModal.jsx       # nuevo: Form.create({ name: "ratingReason" })
    src/components/radar-mp/__tests__/CostAssumptionsDrawer.test.jsx   # nuevo
    src/components/radar-mp/__tests__/AssumptionsTableModal.test.jsx  # nuevo
    src/components/radar-mp/__tests__/CostRatingSelect.test.jsx       # nuevo
    src/api/endpoints/radar-mp.endpoints.js          # endpoints del MVP (cambia)
    src/api/services/radar-mp.service.js             # funciones de la sección C4 (cambia)
    src/api/services/__tests__/radar-mp-cost.service.test.js   # nuevo
    src/api/services/__tests__/validate-dataset.test.js        # casos nuevos (cambia)
    src/api/mocks/radar-mp/mock-store.js             # costAdjustments y costRatings en memoria (cambia)
    src/api/mocks/radar-mp/validate-dataset.js       # campos nuevos (cambia)
    src/api/mocks/radar-mp/fixtures/demo.json        # campos nuevos (cambia)
```

Los componentes de `components/radar-mp/cost/` no importan el service: reciben datos y callbacks por props. Solo `CostTab.jsx` y `CostSummarySection.jsx` llaman al service.

### C3. Datos

#### C3.1 Origen

- **Pruebas y demostración:** `demo.json` del portal, ficticio, en git, con los tres clientes y las diez propuestas del v2 más los campos nuevos.
- **Sesiones con SDL:** `session.json` de los skills, igual que en el v2 (fuera de git y del build). Puede no traer los campos nuevos (D-C05, D-C06 y D-C07).

#### C3.2 Campos nuevos del conjunto de datos

Se agregan a la forma de la sección 3.2 de esta spec (F01). Las reglas del v2 siguen igual.

```json
{
  "clients": [
    { "id": "c1", "name": "Cliente Alfa", "segment": "Value", "lastSearchAt": null, "hourlyCost": [400, 1200] }
  ],
  "recommendations": [
    { "id": "r01", "clientId": "c1", "priority": "high", "priorityReason": "Producto fuera de soporte", "riskCategory": "unsupported_product" }
  ],
  "costAssumptions": {
    "globals": { "offHoursRate": [45, 65], "actionRate": [50, 70] },
    "categories": {
      "unsupported_product": {
        "label": "Producto fuera de soporte",
        "probability": [10, 30], "downtimeHours": [4, 12], "otherCosts": [0, 2000],
        "offHoursHours": [6, 16], "actionHours": [16, 40], "equipmentCost": [0, 3000]
      }
    }
  }
}
```

| Campo | Regla |
|---|---|
| Par `[min, max]` | Lista de dos números finitos, ≥ 0, con `min ≤ max`. En `probability`, además, `max ≤ 100`. |
| `clients[].hourlyCost` | Opcional. Un par o `null`. |
| `recommendations[].riskCategory` | Opcional. Si viene, es una de las 11 claves de `RISK_CATEGORY_KEYS` (sección 7 de `02-diseno.md`) y existe en `costAssumptions.categories` del conjunto activo. |
| `costAssumptions` | Opcional (D-C05). Si viene: `globals.offHoursRate` y `globals.actionRate` son pares; `categories` es un objeto cuyas claves están en `RISK_CATEGORY_KEYS`; cada categoría tiene `label` (texto no vacío) y los seis pares `probability`, `downtimeHours`, `otherCosts`, `offHoursHours`, `actionHours` y `equipmentCost`. |

`validateDataset` aplica estas reglas. Un incumplimiento produce el mismo error del v2: `ServiceError` 500 con «El archivo de propuestas no tiene el formato esperado.» y el campo solo en `error.details`. `demo.json` sin `costAssumptions` hace fallar la carga (es la tabla por defecto, D-C05).

**`demo.json` del portal:**

| Cliente | `hourlyCost` | Propuestas y `riskCategory` |
|---|---|---|
| c1 Cliente Alfa | `[400, 1200]` | r01 `unsupported_product` (alta), r02 `recurring_failure` (alta), r03 `pm_finding`, r04 `open_ticket`, r05 `improvement` |
| c2 Cliente Beta | `null` | r06 `unsupported_product` (alta), r07 `capacity_limit`, r08 `improvement` |
| c3 Cliente Gamma | `[300, 900]` | r09 `open_ticket`, r10 `improvement` (sin propuestas altas) |

`costAssumptions` lleva las 11 categorías y los valores generales de la sección 7 de `02-diseno.md`, sin cambios.

#### C3.3 Categoría deducida de `priorityReason` (D-C06)

Comparación exacta después de `trim()`. Incluye las razones del criterio de los skills y las de `demo.json`.

| `priorityReason` | `riskCategory` |
|---|---|
| «Producto fuera de soporte» | `unsupported_product` |
| «Falla recurrente en bitácoras», «Recurrente en bitácoras» | `recurring_failure` |
| «Riesgo de pérdida de datos» | `data_loss` |
| «Componente crítico sin redundancia» | `no_redundancy` |
| «Hallazgo repetido sin atender» | `repeated_finding` |
| «Capacidad al límite» | `capacity_limit` |
| «Vencimiento próximo» | `upcoming_expiration` |
| «Pendiente abierto en bitácora», «Pendiente en bitácora» | `open_ticket` |
| «Hallazgo confirmado por incidente» | `confirmed_by_incident` |
| «Hallazgo del preventivo», «Otro hallazgo del preventivo» | `pm_finding` |
| «Mejora sugerida», «Mejora repetida sin atender» | `improvement` |

La tabla vive en el service (`PRIORITY_REASON_TO_CATEGORY`). Cada fila indica `categorySource`: `"dataset"`, `"priorityReason"` o `null`.

#### C3.4 Estado en memoria y escenarios

- `mock-store.js` agrega `costAdjustments` (`Map`: id de propuesta → supuestos que difieren de la tabla) y `costRatings` (`Map`: id → `{ rating, reason }`). `resetMockStore` los vacía.
- Los escenarios `?scenario=` del v2 (`normal`, `loading`, `empty`, `error`, `denied`) y la latencia de 300 ms se aplican igual a las funciones nuevas. En `error`, las lecturas rechazan con 500; las escrituras no, como en el v2.

### C4. Contratos

#### C4.1 Cálculo (`src/helpers/radar-mp/calculate-cost.js`)

Funciones puras, sin estado ni llamadas.

**`ASSUMPTION_KEYS`**, en el orden del panel: `probability`, `downtimeHours`, `hourlyCost`, `otherCosts`, `offHoursHours`, `offHoursRate`, `actionHours`, `actionRate`, `equipmentCost`. Cada uno es un par `[min, max]`; `hourlyCost` puede ser `null`.

**`calculateCost(assumptions)`** (versión 4) recibe los nueve supuestos ya validados y devuelve:

```js
{
  clientCost: { low, central, high } | null,   // null si hourlyCost es null
  gbmCost: { low, central, high },             // horas extra de GBM; no se suma al del cliente (D-C17)
  actionCost: { low, central, high },
  balance: { kind, ratio },                    // kind en BALANCES; ratio null si no se calcula
  clientCostMissing: boolean,
}
```

Con `i = 0` para el rango bajo (todos los mínimos), `i = 1` para el alto (todos los máximos) y `m(x) = (x[0] + x[1]) / 2` para el punto medio de cada supuesto:

```text
clientCost.low/high   = Math.round(probability[i] × (downtimeHours[i] × hourlyCost[i] + otherCosts[i]) / 100)
clientCost.central    = Math.round(m(probability) × (m(downtimeHours) × m(hourlyCost) + m(otherCosts)) / 100)
gbmCost.low/high      = Math.round(probability[i] × (offHoursHours[i] × offHoursRate[i]) / 100)
gbmCost.central       = Math.round(m(probability) × (m(offHoursHours) × m(offHoursRate)) / 100)
actionCost.low/high   = actionHours[i] × actionRate[i] + equipmentCost[i]
actionCost.central    = Math.round(m(actionHours) × m(actionRate) + m(equipmentCost))
ratio                 = clientCost.central / actionCost.central
balance.kind          = "clientCostMissing" si hourlyCost es null (ratio null);
                        si actionCost.central es 0: "noActionHigher" con ratio null si clientCost.central > 0,
                        y "similar" con ratio null si los dos son 0;
                        "noActionHigher" si ratio ≥ 1.25; "similar" si 0.8 ≤ ratio < 1.25; "actionHigher" si ratio < 0.8.
```

`BALANCES = { NO_ACTION_HIGHER: "noActionHigher", SIMILAR: "similar", ACTION_HIGHER: "actionHigher", CLIENT_COST_MISSING: "clientCostMissing" }`. El valor central siempre queda entre el bajo y el alto, porque cada supuesto es un número no negativo. `otherCosts` va al costo del cliente mientras no se cierre PA-C07. `COMPARISONS`, `compareRanges` y `noActionCost` se retiran.

**Resultados esperados** con la tabla de `demo.json` y `hourlyCost` de `[400, 1200]`. Los montos van en USD y se escriben bajo – central – alto. Son los valores de las pruebas por categoría:

| `riskCategory` | Cliente | GBM | Actuar | Cociente | Balance | Balance con `[300, 900]` |
|---|---|---|---|---|---|---|
| `unsupported_product` | 160 – 1,480 – 4,920 | 27 – 121 – 312 | 800 – 3,180 – 5,800 | 0.47 | actionHigher | actionHigher |
| `recurring_failure` | 320 – 1,898 – 5,390 | 72 – 242 – 546 | 400 – 1,460 – 2,680 | 1.30 | noActionHigher | similar (1.00) |
| `data_loss` | 210 – 2,288 – 7,760 | 18 – 110 – 312 | 400 – 1,960 – 3,680 | 1.17 | similar | similar |
| `no_redundancy` | 160 – 1,663 – 5,550 | 27 – 106 – 260 | 1,400 – 3,720 – 6,120 | 0.45 | actionHigher | actionHigher |
| `repeated_finding` | 160 – 1,275 – 4,040 | 36 – 116 – 260 | 200 – 850 – 1,620 | 1.50 | noActionHigher | similar |
| `capacity_limit` | 120 – 1,013 – 3,180 | 27 – 99 – 234 | 200 – 1,480 – 2,840 | 0.68 | actionHigher | actionHigher |
| `upcoming_expiration` | 200 – 2,870 – 9,540 | 45 – 193 – 468 | 600 – 1,990 – 3,420 | 1.44 | noActionHigher | similar |
| `open_ticket` | 0 – 160 – 720 | 5 – 28 – 78 | 100 – 300 – 560 | 0.53 | actionHigher | actionHigher |
| `confirmed_by_incident` | 240 – 1,380 – 3,850 | 27 – 110 – 260 | 200 – 730 – 1,340 | 1.89 | noActionHigher | noActionHigher |
| `pm_finding` | 0 – 231 – 1,060 | 2 – 17 – 52 | 100 – 550 – 1,060 | 0.42 | actionHigher | actionHigher |
| `improvement` | 0 – 10 – 60 | 0 – 1 – 7 | 100 – 300 – 560 | 0.03 | actionHigher | actionHigher |

- Con `hourlyCost: null`, cada categoría da `clientCost: null`, `balance.kind: "clientCostMissing"`, `ratio: null`, y los mismos GBM y Actuar de la tabla.
- `improvement` se calcula igual en la función pura, pero el service no la muestra (D-C19).
- `no_redundancy` (1,662.5 → 1,663) y `capacity_limit` (1,012.5 → 1,013) prueban el redondeo hacia arriba en la mitad del valor central. `open_ticket` (GBM bajo 4.5 → 5) e `improvement` (GBM alto 6.5 → 7) lo prueban en el rango, como en la versión 3.

**`validateAssumptions(assumptions)`** devuelve `{ valid: boolean, errors: { [key]: mensaje } }`, con los mensajes de `02-diseno.md`, sección C5:

| Caso | Mensaje |
|---|---|
| Falta el mínimo o el máximo (en `hourlyCost`, solo si falta uno de los dos) | «Escriba el mínimo y el máximo.» |
| Un valor negativo | «Los valores no pueden ser negativos.» |
| `min > max` | «El mínimo no puede ser mayor que el máximo.» |
| `probability` fuera de 0 a 100 | «La probabilidad debe estar entre 0 y 100%.» |

`hourlyCost` con los dos campos vacíos es válido y vale `null`.

**Formatos** (separador de miles con coma; ninguno muestra decimales de dólar):

| Función | Entrada | Salida |
|---|---|---|
| `formatUsd(n)` | `5232` | `"5,232 USD"` |
| `formatApproxUsd(n)` (D-C20) | `1480`, `1663`, `850`, `99`, `0`, `10008` | `"≈ 1,500 USD"`, `"≈ 1,700 USD"`, `"≈ 850 USD"`, `"≈ 99 USD"`, `"≈ 0 USD"`, `"≈ 10,000 USD"` |
| `formatBetweenUsd({ low, high })` | `{ low: 160, high: 4920 }` | `"entre 160 y 4,920 USD"` |
| `formatRatio(r)` | `1.2963`, `1.89`, `12.4` | `"1.3"`, `"1.9"`, `"12"` (un decimal por debajo de 10, sin decimales desde 10) |
| `formatPair(pair, unit)` | `[4, 12], "h"`; `[10, 30], "%"`; `[0, 2000], "USD"` | `"4 – 12 h"`, `"10 – 30 %"`, `"0 – 2,000 USD"` |

`formatUsdRange` se conserva para el CSV y el panel.

#### C4.2 Service (`src/api/services/radar-mp.service.js`)

Todas las funciones son asíncronas y usan `runOperation` del v2. Los errores son `ServiceError` con `status` y `apiMessage`; la vista nunca muestra `error.message`. Las funciones del v2 no cambian.

| Función | Entrada | Salida | Errores |
|---|---|---|---|
| `getCostAssumptions()` | ninguna | `{ isProvisional: true, globals, categories: [{ key, label, probability, downtimeHours, otherCosts, offHoursHours, actionHours, equipmentCost }] }` en el orden de `RISK_CATEGORY_KEYS` | 500 |
| `getCostEstimates(clientId)` | `clientId` | `{ clientId, clientName, hourlyCost, recommendations: [fila] }`, en el mismo orden y con la misma `position` que `getRecommendations` | 404 «El cliente no existe.» (salvo en el escenario `empty`, que devuelve la lista vacía); 500 |
| `saveCostAdjustment(id, assumptions)` | Los nueve supuestos | La fila actualizada. Guarda solo los supuestos que difieren de la tabla; si no queda ninguno, borra el ajuste. | 400 «Los supuestos no son válidos.» (el campo va en `details`); 404 «La recomendación no existe.»; 409 «Esta propuesta no tiene categoría y no se puede ajustar.»; 409 «Esta propuesta es una mejora y no tiene costo que ajustar.» (versión 4, D-C19) |
| `saveCostRating(id, { rating, reason })` | `rating` en `pending`, `credibleWouldUse`, `credibleWouldNotUse`, `notCredible` | La fila actualizada. El motivo se recorta; es obligatorio de 10 a 300 caracteres con `credibleWouldNotUse` y `notCredible`, y se descarta con las demás. `pending` borra la calificación. | 400 «La calificación no es válida.» o «El motivo debe tener entre 10 y 300 caracteres.»; 404; 409 «Esta propuesta no tiene categoría y no se puede calificar.»; 409 «Esta propuesta es una mejora y no tiene costo que calificar.» (versión 4, D-C19) |
| `getCostSummary()` | ninguna | `{ clients: [resumen], total: resumen }`, clientes por nombre | 500 |
| `exportCostSummary()` | ninguna | `{ fileName, blob }` | 500 |

**Fila** de `getCostEstimates`:

```js
{
  id, position, priority, priorityReason, text, risk,
  riskCategory, categoryLabel, categorySource,  // null si no hay categoría
  tableAssumptions,                              // los nueve supuestos de la tabla y del cliente; null sin categoría
  assumptions,                                   // los efectivos: tabla + ajustes; null sin categoría
  adjustedFields: ["downtimeHours"],             // claves que difieren de la tabla
  estimate,                                      // calculateCost(assumptions); null sin categoría o si notApplicable
  notApplicable,                                 // versión 4: true si riskCategory está en NOT_CALCULATED_CATEGORIES
  rating, reason,                                // "pending" y null por defecto
}
```

Con `notApplicable: true`, `tableAssumptions` y `assumptions` sí vienen (la categoría existe), pero `estimate` es `null`. La vista une cada fila de `getCostEstimates` con la de `getRecommendations` por `id` (tienen el mismo orden y la misma `position`), para tener en una sola fila la clasificación de F01 y el costo de F02.

**Resumen** (por cliente y total): `{ clientId, clientName, highRatedCount, highTotalCount, credibleWouldUseCount, credibleWouldUsePercentage, credibleWouldNotUseCount, notCredibleCount, adjustedCount }`. Los conteos de calificación cuentan solo propuestas de prioridad alta. El porcentaje es `Math.round(credibleWouldUseCount / highRatedCount × 100)`, o `null` si `highRatedCount` es 0. `adjustedCount` cuenta propuestas ajustadas de cualquier prioridad. En `total`, `clientId` y `clientName` son `null` y el porcentaje se calcula sobre la suma, no como promedio de porcentajes.

**CSV** (`exportCostSummary`): UTF-8 con BOM, separador coma, campos entre comillas, `\r\n`, y la misma neutralización de fórmulas del v2 (`toCsvField`: apóstrofo ante `=`, `+`, `-`, `@`, tabulador o retorno de carro). Nombre: `radar-mp-costo-aaaa-mm-dd-hhmm.csv`. Encabezado:

```text
row_type,client,recommendation_id,position,priority,risk_category,rating,reason,adjustments,client_cost_low,client_cost_central,client_cost_high,gbm_cost_low,gbm_cost_central,gbm_cost_high,action_low,action_central,action_high,balance,balance_ratio,high_rated,high_total,credible_would_use,credible_would_use_percentage,credible_would_not_use,not_credible,adjusted_count
```

Versión 4: se quitan `no_action_low`, `no_action_high` y `comparison`; se agregan los tres valores centrales, `balance` (el `kind`) y `balance_ratio` (dos decimales con punto, o vacío si es `null`). Es un cambio de contrato con el análisis de ASM-02 (D-C17 y D-C18).

- Una fila `summary` por cliente y una `total`, con las columnas del resumen y vacías las de detalle.
- Una fila `detail` por cada propuesta calificada o ajustada, con las columnas de detalle y vacías las del resumen. `adjustments` lista los supuestos ajustados en el orden de `ASSUMPTION_KEYS`, como `downtimeHours=2-8; hourlyCost=500-900` (`hourlyCost=sin dato` si se dejó vacío). Sin costo del cliente, las tres columnas `client_cost_*` y `balance_ratio` van vacías, y `balance` dice `clientCostMissing`.

**Endpoints del MVP** (`radar-mp.endpoints.js`; el prototipo no los llama):

- `getCostAssumptions: () => \`${BASE}/cost-assumptions\``
- `getCostEstimates: (encryptedClientId) => \`${BASE}/clients/${encryptedClientId}/cost-estimates\``
- `saveCostAdjustment: (encryptedRecommendationId) => \`${BASE}/recommendations/${encryptedRecommendationId}/cost-adjustment\`` (PUT)
- `saveCostRating: (encryptedRecommendationId) => \`${BASE}/recommendations/${encryptedRecommendationId}/cost-rating\`` (PUT)
- `getCostSummary: () => \`${BASE}/cost-summary\``
- `exportCostSummary: () => \`${BASE}/cost-summary/export\``

### C5. Criterios de aceptación

Textos exactos: `02-diseno.md`, sección 5. Los criterios del v2 (CA-06 a CA-19 de F01) se conservan por medio de sus pruebas (D-C13).

#### HU-C01 [Frontend] Ver el costo de no actuar de una propuesta

- **CA-C01** (versión 4) `Index.jsx` muestra tres pestañas, en este orden: «Mis clientes» (`clientes`), «Propuestas y costo» (`propuestas`, `TAB_KEYS.PROPOSALS`) y «Resumen de la sesión» (`resumen`). `?tab=costo` abre «Propuestas y costo» sin reescribir la URL. No existen las pestañas «Propuestas» ni «Costo de no actuar». El rol se sigue resolviendo con `getMe()` antes de cualquier otra llamada; con `role: null` no se monta la pestaña ni se llama a `getRecommendations` ni a `getCostEstimates`.
- **CA-C02** (versión 4) `ProposalsTab.jsx` llama en paralelo a `getRecommendations` y a `getCostEstimates` del cliente, y además a `getClients` y a `getCostAssumptions`. El `Select` de clientes está ligado a `?client=`; sin el parámetro, o con un id que no está en la lista, elige el primer cliente por nombre. Muestra:
  - el título «Propuestas para {cliente}» y el subtítulo;
  - «Buscar propuestas» con «Última búsqueda: {fecha}» (CA-18);
  - el enlace «Ver el criterio de prioridad» (CA-08);
  - el aviso de una línea (CA-C05) y la línea del costo por hora del cliente («Costo por hora de caída del cliente: 400 – 1,200 USD/h»).
  No muestra los indicadores de total y por prioridad ni el botón «Volver a mis clientes».
- **CA-C03** (versión 4) Por cada propuesta, una fila de `Table` (`rowKey="id"`, 10 por página con «Total: {n}», clases de prioridad del v2) con **cinco columnas**:
  - **«Propuesta»:** posición, `PriorityTag` y razón, «Nueva» si `isNew`, texto, frase de riesgo y fuentes en texto pequeño.
  - **«Si no se actúa»** (`CostCell`): el valor central del costo para el cliente («≈ 1,500 USD»), «entre {bajo} y {alto} USD», «Para GBM: ≈ {central} en horas extra» en texto pequeño, «Categoría: {etiqueta} · provisional» y el enlace «Ajustar supuestos». Si la propuesta está ajustada, lleva la etiqueta «Ajustada».
  - **«Si se actúa»:** el valor central y «entre {bajo} y {alto} USD».
  - **«Balance»** (`BalanceTag`, CA-C23).
  - **«Tu evaluación»:** «¿Qué harías?» encima de «¿El costo es creíble?» (CA-C22).
  Los montos usan las funciones de formato de la sección C4.1.
- **CA-C04** (versión 4) `calculateCost` da los resultados de la tabla de la sección C4.1 para las 11 categorías, con `hourlyCost` de `[400, 1200]`, de `[300, 900]` y `null`. Los umbrales del balance: un cociente de exactamente 1.25 da `noActionHigher`, 0.8 da `similar` y 0.79 da `actionHigher`. La pantalla muestra los mismos números que la función: en r01 de Cliente Alfa, «≈ 1,500 USD», «entre 160 y 4,920 USD», «≈ 3,200 USD», «entre 800 y 5,800 USD» y «Actuar cuesta más».
- **CA-C05** (versión 4) El aviso es una sola línea: «Cifras de ejemplo, todavía no validadas.» y el enlace «Ver la tabla de supuestos», que abre `AssumptionsTableModal` (`Modal` con `visible` y una `Table` de solo lectura con los datos de `getCostAssumptions`).
  - Cada celda de la tabla lleva su unidad: «10 – 30 %», «4 – 12 h», «0 – 2,000 USD».
  - Los valores generales se dicen con «USD/h», y la columna «Horas extra de GBM» lleva su ayuda.
  - El modal se cierra con «Cerrar».
  - Cada fila conserva «Categoría: {etiqueta} · provisional».
- **CA-C06** (versión 4) Con `hourlyCost: null` (Cliente Beta):
  - la línea del cliente dice «Falta el costo por hora del cliente: se muestra solo el costo para GBM.»;
  - «Si no se actúa» muestra «Falta el costo por hora del cliente» en lugar del valor del cliente, sin «entre … y …» del cliente, y conserva «Para GBM: ≈ 120 USD en horas extra» (r06) y «Ajustar supuestos»;
  - «Balance» dice «Falta el costo por hora del cliente», en tono neutro.
  Ninguna parte del código pone un valor por defecto.
- **CA-C07** El `Checkbox` «Solo prioridad alta» está desmarcado al entrar y filtra en pantalla sin llamar al service. Sin propuestas: «Este cliente no tiene propuestas por ahora.» (el texto de F01). Con el filtro y sin propuestas altas (Cliente Gamma): «Este cliente no tiene propuestas de prioridad alta.».
- **CA-C08** La pestaña maneja carga (`Spin` «Cargando información...»), vacío, error (`Alert` con `role="alert"`, `apiMessage` y «Reintentar», que vuelve a llamar al service) y sin acceso, como el v2. Si falla cualquiera de las cuatro lecturas, se muestra el estado de error.
- **CA-C09** (versión 4) Una propuesta sin `riskCategory` toma la categoría de la sección C3.3.
  - Si no se puede deducir, «Si no se actúa» dice «Sin categoría: no se puede calcular.», sin montos ni «Ajustar supuestos». «Si se actúa» y «Balance» quedan vacíos y «¿El costo es creíble?» está deshabilitado.
  - Con `notApplicable` (D-C19), «Si no se actúa» dice «No aplica: es una mejora», con las mismas restricciones.
  - En los dos casos «¿Qué harías?» sigue habilitado.
- **CA-C10** `validateDataset` acepta `demo.json` con los campos nuevos y un conjunto del v2 sin ellos (más la tabla por defecto). Rechaza un `riskCategory` desconocido, un par con `min > max`, un valor negativo, una probabilidad mayor que 100, un `hourlyCost` que no es par ni `null` y una categoría de `costAssumptions` sin `label`.

#### HU-C02 [Frontend] Ajustar los supuestos de una propuesta

- **CA-C11** (versión 4) «Ajustar supuestos» es un enlace dentro de «Si no se actúa». Agrega `rec=<id>` a la URL con `history.replace`, conservando `tab` y `client` (sin entrada nueva en el historial, para que «Atrás» no reabra el panel). Abre `CostAssumptionsDrawer` (a la derecha, de 480 px) con el resultado de la propuesta y los nueve supuestos, llenos con los valores efectivos.
  - Los campos son `<clave>Min` y `<clave>Max`, con `InputNumber` y `min={0}`; la probabilidad lleva además `max={100}`.
  - Cada etiqueta lleva su unidad, según la sección C5 de `02-diseno.md`.
  - «Horas extra de GBM (noches y fines de semana) (h)» muestra su ayuda de una línea.
  - Un `rec` que no existe, o que corresponde a una propuesta sin cálculo, no abre el panel.
- **CA-C12** (versión 4) Al cambiar un valor válido, el resultado del panel se recalcula con `calculateCost` en menos de 1 segundo, sin llamar al service. El resultado muestra «Si no se actúa», «Si se actúa» y «Balance» con los mismos formatos de la fila, y la línea de GBM.
- **CA-C13** Un valor no válido muestra su mensaje bajo el campo (`validateStatus="error"`), no se aplica y el resultado anterior se mantiene. El service vuelve a validar y rechaza con 400.
- **CA-C14** Un campo que difiere de la tabla lleva la etiqueta «Ajustado», y la fila de la lista, «Ajustada». «Restablecer valores de la tabla» devuelve todos los campos a `tableAssumptions` y quita las etiquetas.
- **CA-C15** «Cerrar» guarda los últimos valores válidos con `saveCostAdjustment`, quita `rec` de la URL con `history.replace` y actualiza la fila. Si el service rechaza, aparece `notification.error` con `apiMessage` y la fila queda como estaba. Los ajustes viven solo en memoria y se pierden al recargar; el aviso `beforeunload` del v2 también se activa con ajustes o calificaciones de costo.

#### HU-C03 [Frontend] Calificar si el rango es creíble

- **CA-C16** (versión 4) Bajo la pregunta «¿El costo es creíble?», `CostRatingSelect` ofrece «Sin calificar», «Creíble y lo usaría», «Creíble, pero no lo usaría» y «No creíble». «Creíble y lo usaría» y «Sin calificar» guardan de inmediato con `saveCostRating` y muestran «Calificación guardada.».
- **CA-C17** Las otras dos opciones abren `RatingReasonModal` sin llamar al service, con su título, la etiqueta «¿Qué no le convence del costo?» y la ayuda (incluida «No escriba nombres de clientes ni de personas.»).
  - El motivo pide de 10 a 300 caracteres («Escriba un motivo de al menos 10 caracteres.»).
  - «Cancelar» devuelve el valor anterior sin llamar al service.
  - Mientras guarda, el selector está deshabilitado. Si el service rechaza, aparece `notification.error` y vuelve el valor anterior.
- **CA-C18** En «Resumen de la sesión», debajo del resumen del v2 (que no cambia), `CostSummarySection` muestra el título «Calculadora del costo de no actuar», el subtítulo de la señal de ASM-02 y una `Table` por cliente más la fila «Total», con estas columnas:
  - «Altas calificadas» («{n} de {total}»);
  - «Creíble y lo usaría» («{n} ({p}%)» o «Sin datos»);
  - «Creíble, pero no lo usaría»;
  - «No creíble»;
  - «Propuestas ajustadas».
  Los números vienen de `getCostSummary`; la vista no los recalcula. Sin calificaciones: «Todavía no ha calificado ninguna propuesta.».
- **CA-C19** «Exportar calificaciones del costo» (D-C09) descarga el CSV de la sección C4.2 (encabezado de la versión 4) por el service, con `createObjectURL`, un enlace con `download` y `revokeObjectURL` diferido. Incluye calificaciones, motivos y ajustes (HU-C02, criterio 4; HU-C03, criterio 3).

#### Versión 4: evaluación en una sola fila

- **CA-C22** La celda «Tu evaluación» tiene dos preguntas cortas, una encima de la otra:
  - «¿Qué harías?»: `ClassificationSelect` de F01, con sus cinco opciones, su modal de motivo y su guardado (CA-13 a CA-15). Mide ASM-01.
  - «¿El costo es creíble?»: `CostRatingSelect` (CA-C16 y CA-C17). Mide ASM-02.
  Cada selector guarda solo con su función (`saveClassification` o `saveCostRating`). Cambiar uno no cambia ni deshabilita el otro, y los dos llegan a su sección del resumen.
- **CA-C23** `BalanceTag` muestra «No actuar cuesta ≈{N} veces más» (tono alto, con `formatRatio`), «Parecido» (neutro), «Actuar cuesta más» (tono bajo) o «Falta el costo por hora del cliente» (neutro). Con el cursor encima (y con el foco del teclado), un `Tooltip` explica el cálculo, por ejemplo: «Compara el costo para el cliente si no se actúa (≈ 1,900 USD) con el costo de actuar (≈ 1,500 USD): 1.3 veces. Cada valor usa el punto medio de cada supuesto. Las horas extra de GBM no entran en el balance.»
- **CA-C24** Todos los números de la pestaña, del panel y de la tabla de supuestos llevan su unidad (USD, h, % o USD/h). Ninguna etiqueta de la interfaz dice «fuera de horario»: dice «Horas extra de GBM» o «Tarifa de horas extra de GBM».

#### Transversal

- **CA-C20** Los componentes nuevos no importan `mock-store` ni `fixtures/` y no usan HTML sin escapar; los textos de los datos y los motivos se muestran como texto plano.
- **CA-C21** `npm run test:ci` pasa con las pruebas de F01 (TC-F1-12 a TC-F1-48), con los ajustes de D-C13 y los de la versión 4: las pruebas de Propuestas pasan a `ProposalsTab`.

### C6. Seguridad

- **Clasificación PG-SDI-024:** GBM Sensitivo (brief, sección C8): montos e información de clientes, según la sección 9.11 de la guía. `session.json` y los CSV quedan sin cifrar en el equipo de quien facilita, como desviación declarada en el brief (sección C2); queda en Q-C01.
- **Datos personales:** no en `demo.json`. Los motivos de calificación son texto libre: la ayuda pide no escribir nombres de clientes ni de personas; el prototipo no lo puede verificar.
- **Envío a servicios de IA:** no. La calculadora es determinista y no llama a ningún modelo ni servicio externo.
- **Qué sale del navegador:** solo los dos CSV que descarga el SDL (el del v2 y el de la calculadora). Ajustes y calificaciones viven en memoria (D-C08).
- **Entrada externa:** `session.json` se valida al cargarlo, incluidos los campos nuevos (CA-C10). Los supuestos que escribe el SDL se validan en pantalla y otra vez en el service (CA-C13). El motivo se recorta y se limita a 300 caracteres.
- **Salida:** CSV con neutralización de fórmulas (sección C4.2). Ningún `href` se arma con datos del archivo; `?rec=` y `?client=` se arman con `buildSearch` a partir de ids.
- **Se conservan** las correcciones del cierre del v1 que trae la copia (H-02 a H-05 y H-11 del v2): sin fuente externa, `session.json` fuera del build, `.gitignore` ampliado, CSV neutralizado y liberación diferida de la URL.

```mermaid
flowchart LR
    subgraph Z1[Zona 1: Claude corporativo de GBM, fuera del prototipo]
        K[Skills de propuestas]
    end
    subgraph Z2[Zona 2: equipo de quien facilita]
        J[session.json o demo.json]
        W[Portal en localhost:5173]
        B[Navegador: ajustes y calificaciones en memoria]
        C[CSV de la calculadora]
    end
    K --> J --> W --> B --> C
```

| ID | Pregunta | Responsable |
|---|---|---|
| Q-C01 | Que Seguridad confirme GBM Sensitivo para el costo por hora del cliente y las tarifas de GBM, y acepte `session.json` y los CSV sin cifrar en el equipo de quien facilita durante el prototipo (PA-C03 del brief). | Iván Castillero, con Seguridad |
| Q-C02 | Quién borra los CSV de la calculadora al cerrar las sesiones con SDL, y con qué evidencia (igual que Q-02 de F01). | Iván Castillero |

### C7. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-C07 | Si «Otros costos directos» incluye multas que paga GBM. Mientras no se cierre, va al costo del cliente; si cambia, solo cambian `calculateCost` y la tabla de la sección C4.1. | Roberto Chiclote |
| PA-C08 | **Sin efecto en esta base:** la copia parte del v2.1, que ya retiró la pestaña Aviso por correo (D-11 de F01). Se propone cerrarlo. | Iván Castillero |
| PA-C09 | Consolidar las 11 categorías en unas 6 (propuesta en `proto/calculadora/05-propuesta-categorias.md`, D-C22). Si se aprueba, cambian la tabla de supuestos, la sección C3.3, `RISK_CATEGORY_KEYS`, el criterio de los skills y los valores esperados de la sección C4.1. | Álvaro Baudrit (con PA-05 de F01), aprueba Iván Castillero |

Siguen abiertos del brief: PA-C01 (quién aprueba la tabla), PA-C02 (tarifa fuera de horario y moneda), PA-C03 (ver Q-C01), PA-C04 (categoría en los skills; mientras tanto aplica D-C06) y PA-C05 (Control Desk).

Observación para la sesión con el SDL (versión 4): con la tabla provisional y `hourlyCost` de `[400, 1200]`, el balance da 4 «No actuar cuesta más», 1 «Parecido» y 6 «Actuar cuesta más» entre las 11 categorías. Es un efecto de los valores ficticios, no del cálculo; conviene decirlo en el paso 1 del guion (`02-diseno.md`, sección C6).
