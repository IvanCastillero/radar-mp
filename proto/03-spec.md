# Especificación del prototipo: radar-mp-lista-priorizada

Versión 6.1 (2026-12-06). La 6.1 agrega Microsoft Clarity para registrar el uso del sitio estático publicado sin backend, la etiqueta de cada SDL en el enlace y las respuestas en `localStorage` (plan B) en ese sitio (sección 15); prevalece sobre las secciones 1 a 14 donde las contradice. Encargo de origen: la sesión gestora, 2026-12-06. Versión 6 (2026-12-04). La 6 agrega el clic en la fila de «Mis clientes», el producto de cada propuesta con su filtro, pruebas del filtro por país con 4 o más países y la vista «Estado de los servicios» (sección 14); prevalece sobre las secciones 1 a 13 donde las contradice. Encargo de origen: la sesión gestora, 2026-12-04. Versión 5.5 (2026-11-30). La 5.5 agrega la barra de búsqueda y filtros, el país del cliente y el evento `filter_changed` (sección 13); prevalece sobre las secciones 1 a 12 donde las contradice. Versión 5.4 (2026-11-30). La 5.4 corrige el desborde del costo y saca el balance de la tabla (sección 12). Versión 5.3 (2026-11-30). La 5.3 cambia los textos de la calculadora para que se entienda sola (sección 11) y prevalece sobre las secciones 9 y 10 donde las contradice. Versión 5.2 (2026-11-27). La 5.2 corrige la 5.1 con la segunda auditoría de seguridad (sección 10, V10), que prevalece sobre V1 a V9 donde las contradice. La 5.1 corrigió la 5 con la primera auditoría (V9). La 5 prepara el sitio para una semana de uso libre con 5 SDL, publicado en el sandbox de AWS con datos ficticios: su especificación es la sección 10 y prevalece sobre las secciones 1 a 9 donde las contradice. Encargo de origen: `proto/encargos/2026-11-27-plataforma-v5.md`.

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

## 10. Versión 5: semana de uso con 5 SDL

Encargo: `proto/encargos/2026-11-27-plataforma-v5.md` (sesión gestora, con las decisiones de Iván Castillero del 2026-11-27). Durante una semana, 5 SDL usan el portal solos, cada uno con su enlace, publicado en el sandbox de AWS del equipo y con datos ficticios. El portal guarda lo que cada uno hace y responde. Un dev del equipo revisa y despliega.

Fuera de alcance: guía de bienvenida dentro del sitio, versión para celular, caja de comentarios por propuesta, bitácoras en el portal, login real y cambios a la lógica de costo.

### V1. Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V01 | **Tres modos de datos**, con `VITE_RADAR_DATASET`: `demo` (por defecto, como hoy), `session` (como hoy, solo en `localhost`) y `sdl` (nuevo). En `sdl`, el conjunto se elige con `?sdl=<CÓDIGO>` y se descarga en tiempo de ejecución desde `/data/sdl/<CÓDIGO>.json`. | Las pruebas y el desarrollo siguen igual. Los códigos no quedan escritos en el JavaScript publicado: quien abre el código del sitio no ve los de los demás SDL. |
| D-V02 | **El código del SDL identifica, no autentica.** Tiene de 10 a 12 caracteres `A-Z` y `0-9`, generados al azar (revisión 5.1, D-V16), no se deduce del nombre, y la relación código-persona la guarda Iván Castillero fuera del repositorio. Quien tenga un enlace puede responder en nombre de ese código. Se acepta porque los datos son ficticios y el sitio vive una semana. | Encargo, punto 2. Se aparta de la sección 9.2 de la guía (autenticación en todo recurso no público): desviación declarada, aceptable para un prototipo con datos ficticios. |
| D-V03 | **Build solo con datos ficticios.** Los conjuntos por SDL viven en `prototipo/web/datasets/sdl/<CÓDIGO>.json`. Un plugin de Vite valida cada uno con `validateDataset(..., { requireFictitious: true })` y lo copia a `dist/data/sdl/`; si alguno no trae `"fictitious": true` o no pasa la validación, el build falla. El nombre de archivo debe cumplir el formato del código. Se mantiene el bloqueo actual: si existe `fixtures/session.json`, el build falla. | Encargo, punto 2. |
| D-V04 | **Backend mínimo en el sandbox de AWS:** API Gateway HTTP API, una Lambda en Node 22 desde la 5.2 (D-V27) sin dependencias propias (usa el AWS SDK v3 que trae el runtime) y una tabla de DynamoDB, en una sola plantilla de AWS SAM (`prototipo/deploy/template.yaml`) con región y nombres como parámetros. | Encargo, punto 3. Se aparta de la sección 4 de la guía (API del Hub en Node 16 con Express y MySQL): Node 16 y Node 20 ya no tienen soporte en Lambda y Express no aporta nada en una sola función. La Lambda conserva la separación del Hub en rutas, controlador, validación y acceso a datos. Desviación declarada. |
| D-V05 | **El backend solo guarda; el cálculo sigue en el navegador.** El service conserva el estado en memoria de `mock-store.js` y `calculateCost` como hoy. Con backend, cada escritura se valida en el service, se envía al backend y solo si responde bien se aplica en memoria. Al abrir el sitio, el service lee lo guardado del código y lo aplica en memoria antes de resolver la primera lectura. | No se toca la lógica de costo (es de la sesión de calculadora) y el cambio a backend queda dentro del service. |
| D-V06 | **Componente → service → apiClient.** `src/api/api-client.js` envuelve `fetch` con tiempo límite de 10 s, JSON, sin cookies ni credenciales (`credentials: "omit"`), y convierte cualquier falla en `ServiceError` con un `apiMessage` genérico. La URL llega por `VITE_RADAR_API_URL`. Sin esa variable, el portal funciona en memoria, como hoy. | Encargo, punto 3. Se usa `fetch` en lugar de axios (el Hub usa axios) para no instalar dependencias (D-09). |
| D-V07 | **Eventos de uso** con una lista cerrada de tipos (sección V3.3), sin textos libres, sin textos de propuestas ni nombres de clientes: solo ids, la pestaña, el valor elegido y las claves de supuestos ajustados. Cada carga de página genera un `visitId` aleatorio (`crypto.randomUUID()`) para contar visitas. Si el envío de un evento falla, se ignora sin avisar al SDL. Sin backend, los eventos quedan en una lista en memoria (para las pruebas). | Encargo, punto 3: saber si entraron, cuántas veces y qué hicieron. |
| D-V08 | **Se guarda la última respuesta por propuesta** (PA-10) y el historial queda en los eventos: cada `classification_saved` y `cost_rated` lleva el valor elegido, sin el motivo. | El historial cuesta poco con eventos y no duplica motivos de texto libre. PA-10 queda resuelto así salvo que Iván Castillero pida otra cosa. |
| D-V09 | **Exportación sin endpoint público.** La lectura de todo para el final de la semana no es una ruta de la API: es una invocación directa de la Lambda (`aws lambda invoke` con `{"action":"export","format":"csv"}` o `"json"`), que solo puede hacer alguien con permiso de IAM en el sandbox. Los SDL no tienen forma de llamarla. | Encargo, punto 3 («lo usan el dev o Iván, no los SDL»). Evita poner una clave en el sitio o una ruta con autenticación aparte. Se aparta del texto del encargo («un endpoint de lectura»): mismo fin, menor superficie. |
| D-V10 | **Sitio en S3 privado detrás de CloudFront**, en la misma plantilla: bucket con todo el acceso público bloqueado, Origin Access Control, HTTPS, la política administrada de cabeceras de seguridad y una CloudFront Function que reescribe `/main/*` a `/index.html`. No se usan páginas de error que devuelvan `index.html`. | La sección 9.9 de la guía exige TLS y el sitio web de S3 solo sirve HTTP y exige lectura pública. Sin respuestas de error con `index.html`, un código inexistente da 403 y no se confunde con un conjunto válido. El encargo deja CloudFront como opción; aquí se recomienda por defecto. |
| D-V11 | **Con backend no hay exportaciones ni aviso al salir.** «Resumen de la sesión» muestra los dos resúmenes sin «Exportar resumen» ni «Exportar calificaciones del costo», y `beforeunload` no se registra. Sin backend, todo queda como en la versión 4. | Encargo, punto 7: las respuestas ya se guardan solas. |
| D-V12 | **Plan B diseñado, no construido** (sección V6): Google Analytics 4 y `localStorage`. Solo se implementa si Iván Castillero lo confirma, con una revisión de esta spec. | Encargo, punto 3. |
| D-V13 | **Pruebas del backend con el ejecutor nativo de Node** (`node --test`), sin dependencias. La Lambda recibe el almacén por inyección: las pruebas usan un almacén en memoria; el adaptador de DynamoDB no se prueba en local y se revisa en el ensayo del dev. `npm run test:ci` en `prototipo/` corre las pruebas del sitio y las del backend. | D-09: no instalar dependencias. |

**Cómo se levanta** (además de lo de la sección 1):

```bash
cd "/Users/ivanmanuel/Radar MP/prototipo/web" && VITE_RADAR_DATASET=sdl npm run dev
```

El sitio queda en `http://localhost:5173/main/radar-mp?sdl=T4K2Q8M1ZP`. Sin `VITE_RADAR_API_URL`, guarda en memoria.

### V2. Árbol de archivos

```text
prototipo/
  package.json                                   # test:ci corre web y backend (cambia)
  .gitignore                                     # datasets/sdl salvo los de prueba (cambia)
  web/
    vite.config.js                               # plugin de conjuntos ficticios; base de la URL (cambia)
    build/fictitious-datasets.js                 # nuevo: checkFictitiousDatasets(dir) y el plugin que copia datasets/sdl al build
    build/__tests__/fictitious-datasets.test.js  # nuevo
    datasets/sdl/T4K2Q8M1ZP.json, T9Q7W3R5XN.json        # nuevos: dos variantes ficticias de demo.json, solo para probar
    .env.example                                 # VITE_RADAR_DATASET=sdl y VITE_RADAR_API_URL (cambia)
    src/api/api-client.js                        # nuevo (D-V06)
    src/api/services/radar-mp.service.js         # código del SDL, persistencia, eventos, linkStatus (cambia)
    src/api/services/__tests__/radar-mp-v5.service.test.js   # nuevo
    src/api/mocks/radar-mp/mock-store.js         # carga por código, aplicar lo guardado (cambia)
    src/api/mocks/radar-mp/validate-dataset.js   # fictitious y requireFictitious (cambia)
    src/api/mocks/radar-mp/fixtures/demo.json    # "fictitious": true (cambia)
    src/api/endpoints/radar-mp.endpoints.js      # rutas del backend de la versión 5 (cambia)
    src/views/radar-mp/Index.jsx                 # franja, enlace no válido, eventos, sin beforeunload con backend (cambia)
    src/views/radar-mp/helpers.js                # textos nuevos, buildSearch con sdl, pluralize, fechas locales (cambia)
    src/views/radar-mp/SummaryTab.jsx, CostSummarySection.jsx   # sin botones con backend (cambian)
    src/views/radar-mp/ProposalsTab.jsx          # evento client_opened (cambia)
    src/components/radar-mp/FictitiousDataBanner.jsx            # nuevo
    src/components/radar-mp/ModuleHeader.jsx     # etiqueta «Prototipo» (cambia)
    src/components/radar-mp/recommendations/SearchProposalsButton.jsx   # texto «Simulado», aviso nuevo, evento (cambia)
    src/components/radar-mp/recommendations/ClassificationSelect.jsx, ReasonModal.jsx   # texto del motivo hasta guardar (cambian)
    src/components/radar-mp/cost/CostRatingSelect.jsx, RatingReasonModal.jsx            # ídem (cambian)
    src/components/Shared/InvalidLinkView.jsx    # nuevo
    + pruebas nuevas o ajustadas en __tests__/ de cada carpeta
  backend/                                       # nuevo (D-V04)
    package.json                                 # "type": "module", test: node --test; sin dependencias
    src/index.mjs                                # handler de la Lambda: arma el almacén de DynamoDB
    src/radar-mp.routes.mjs                      # tabla de rutas y despacho
    src/radar-mp.controller.mjs                  # respuestas { success, data, message }
    src/radar-mp.validation.mjs                  # validación de código, ids, cuerpos y eventos
    src/radar-mp.db.mjs                          # adaptador de DynamoDB
    src/memory-store.mjs                         # almacén en memoria para pruebas
    src/export.mjs                               # exportación a CSV o JSON (D-V09)
    test/*.test.mjs
  deploy/                                        # nuevo
    template.yaml                                # AWS SAM: S3, CloudFront, HTTP API, Lambda, DynamoDB
    README.md                                    # guía para el dev
```

Lo que se retire va al scratchpad de la sesión de plataforma; no se borra nada.

### V3. Datos y contratos

#### V3.1 Conjunto por SDL

Misma forma de las secciones 3.2 y C3.2, más un campo obligatorio en el modo `sdl` y en el build:

| Campo | Regla |
|---|---|
| `fictitious` | `true`. `validateDataset(dataset, { requireFictitious: true })` rechaza el conjunto si falta o no es `true`. En los modos `demo` y `session` el campo es opcional, para no romper los `session.json` existentes. |

- `demo.json` lleva `"fictitious": true`.
- `T4K2Q8M1ZP.json` y `T9Q7W3R5XN.json` son variantes de `demo.json` con otros clientes ficticios (otros nombres y otras propuestas, sin datos reales). Sirven para probar mientras la sesión de datos entrega los 5 conjuntos. Los 5 reales se nombran con el código del SDL y quedan fuera de git (`.gitignore`), igual que su relación con las personas.
- El service valida el código con `/^[A-Z0-9]{10,12}$/` **antes** de pedir el archivo; un código con otro formato no genera ninguna petición.

#### V3.2 Service (`radar-mp.service.js`), cambios

| Función | Cambio |
|---|---|
| `getMe()` | En modo `sdl` devuelve `{ displayName, role, sdlCode, linkStatus }`. `linkStatus` es `"valid"` si el código tiene formato, el archivo existe y pasa la validación; si no, `"invalid"` con `role: null` y sin cargar datos. En `demo` y `session`, `linkStatus: "valid"` y `sdlCode: null`. Con backend, además, lee lo guardado del código (`GET /sdl/{code}/answers`) y lo aplica en memoria; si esa lectura falla, rechaza con 500 «No se pudo cargar la información. Intente de nuevo en unos minutos.». |
| `saveClassification`, `saveCostRating`, `saveCostAdjustment`, `searchProposals` | Validan igual que hoy. Con backend, envían la respuesta (`PUT`) y solo si el backend responde bien la aplican en memoria. Si falla, rechazan con el `apiMessage` de guardado de hoy y la memoria no cambia. Después de guardar, registran su evento. |
| `trackEvent(type, data)` | Nueva. Arma el evento con `visitId`, `occurredAt` (ISO) y los campos permitidos del tipo; lo envía con `POST /sdl/{code}/events` sin esperar la respuesta para seguir. Nunca rechaza. |
| `isBackendEnabled()` | Nueva. `true` si existe `VITE_RADAR_API_URL` y el modo es `sdl`. La usan Index y Resumen para D-V11. |
| `getSessionSummary`, `getCostSummary` | Sin cambios: se calculan sobre la memoria, que ya tiene lo guardado. |

#### V3.3 Eventos

| `type` | Campos además de `visitId` y `occurredAt` | Dónde se registra |
|---|---|---|
| `site_opened` | ninguno | Index, cuando `getMe` resuelve con `linkStatus: "valid"` |
| `tab_changed` | `tab` en `clientes`, `propuestas`, `resumen` | Index, al cambiar de pestaña |
| `client_opened` | `clientId` | ProposalsTab, al mostrar un cliente |
| `classification_saved` | `recommendationId`, `value` (clave de clasificación) | service, tras guardar |
| `cost_rated` | `recommendationId`, `value` (clave de calificación) | service, tras guardar |
| `assumptions_adjusted` | `recommendationId`, `fields` (claves de `ASSUMPTION_KEYS`) | service, tras guardar |
| `search_clicked` | `clientId` | SearchProposalsButton, al pulsar |

#### V3.4 API del backend

Base: la URL de la HTTP API. Respuestas `{ success, data, message }` con `message` en español. Solo `GET`, `PUT` y `POST`. CORS solo para el origen del sitio (parámetro `SiteOrigin`, o el dominio de CloudFront de la misma plantilla), métodos `GET, PUT, POST, OPTIONS` y cabecera `content-type`.

| Método y ruta | Cuerpo | Respuesta | Errores |
|---|---|---|---|
| `GET /sdl/{code}/answers` | ninguno | `{ classifications: { [recId]: { classification, reason } }, costRatings: { [recId]: { rating, reason } }, costAdjustments: { [recId]: { [key]: par o null } }, searches: { [clientId]: searchedAt } }` | 404 «El enlace no es válido.» si el código no está en `allowed-ids.json` |
| `PUT /sdl/{code}/classifications/{recId}` | `{ classification, reason }` | la respuesta guardada | 400 con el campo; 404 |
| `PUT /sdl/{code}/cost-ratings/{recId}` | `{ rating, reason }` | ídem | 400; 404 |
| `PUT /sdl/{code}/cost-adjustments/{recId}` | `{ assumptions }` (solo las claves que difieren de la tabla; vacío borra) | ídem | 400; 404 |
| `PUT /sdl/{code}/searches/{clientId}` | `{ searchedAt }` | ídem | 400; 404 |
| `POST /sdl/{code}/events` | un evento de la sección V3.3 | `{ received: true }` | 400; 404 |

Validación en la Lambda (`radar-mp.validation.mjs`, guía 9.5), con lista blanca y en este orden:

- Cuerpo de 4 KB como máximo y JSON válido; si no, 400 «La solicitud no es válida.».
- `code` cumple `/^[A-Z0-9]{10,12}$/` y está en `allowed-ids.json` (revisión 5.1, D-V14); si no, 404.
- `recId` y `clientId` cumplen `/^[A-Za-z0-9_-]{1,40}$/`.
- `classification` y `rating` en las listas de las secciones 5 y C5. El motivo se recorta: de 5 a 300 caracteres con «Incorrecta» y «Sin valor», de 10 a 300 con «Creíble, pero no lo usaría» y «No creíble»; con las demás opciones se descarta.
- Ajustes: claves en `ASSUMPTION_KEYS`; cada valor es un par de números finitos, ≥ 0, mínimo ≤ máximo, probabilidad ≤ 100, o `null` solo en `hourlyCost`. Es una copia de las reglas de `validateAssumptions`; si la sesión de calculadora cambia esas reglas, hay que cambiar las dos.
- Fechas ISO 8601. Evento: `type` en la lista de V3.3, solo sus campos permitidos (otro campo da 400), `visitId` UUID.
- Los 400 nombran el campo, no repiten el valor.

#### V3.5 Tabla de DynamoDB

Una tabla, facturación por demanda, cifrado en reposo por defecto (AES-256 con clave administrada por AWS) y TTL en `expiresAt` a 120 días.

| `pk` | `sk` | Atributos |
|---|---|---|
| `SDL#<code>` | `ANSWER#classification#<recId>` | `classification`, `reason`, `updatedAt`, `expiresAt` |
| `SDL#<code>` | `ANSWER#costRating#<recId>` | `rating`, `reason`, `updatedAt`, `expiresAt` |
| `SDL#<code>` | `ANSWER#costAdjustment#<recId>` | `assumptions`, `updatedAt`, `expiresAt` |
| `SDL#<code>` | `ANSWER#search#<clientId>` | `searchedAt`, `updatedAt`, `expiresAt` |
| `SDL#<code>` | `EVENT#<occurredAt>#<uuid>` | el evento, `receivedAt`, `expiresAt` |

Un `PUT` reemplaza la respuesta anterior; si la clasificación vuelve a `pending` o la calificación a `pending`, o los ajustes quedan vacíos, se borra el elemento.

**Exportación** (D-V09): la Lambda invocada con `{ "action": "export", "format": "csv" }` devuelve `{ fileName, content }`, con `fileName` `radar-mp-export-aaaa-mm-dd-hhmm.csv` (o `.json`). El CSV (UTF-8 con BOM, campos entre comillas y neutralización de fórmulas como en la sección 4) tiene el encabezado `row_type,sdl_code,item_id,value,reason,detail,occurred_at` y una fila por respuesta (`classification`, `cost_rating`, `cost_adjustment`, `search`) y por evento (`event`). Con `"format": "json"` devuelve los elementos tal como están en la tabla.

#### V3.6 Infraestructura (`prototipo/deploy/template.yaml`)

- **Parámetros:** `ProjectName` (por defecto `radar-mp-proto`), `SiteOrigin` (opcional; si falta, el dominio de CloudFront). La región es la del despliegue.
- **Recursos:** bucket S3 privado con todo el acceso público bloqueado y cifrado SSE-S3; distribución de CloudFront con OAC, `redirect-to-https`, TLS 1.2 como mínimo, la política administrada `SecurityHeadersPolicy` y la CloudFront Function de D-V10; HTTP API con CORS y límite de 10 solicitudes por segundo (ráfaga de 20) en la etapa por defecto; Lambda `nodejs22.x` (D-V27), 128 MB, 10 s, con permisos solo de `GetItem`, `PutItem`, `DeleteItem` y `Query` sobre su tabla (y `Scan` para la exportación); grupo de logs con retención de 30 días; tabla de DynamoDB de V3.5.
- **Salidas:** URL del sitio, URL de la API, nombre del bucket, id de la distribución y nombre de la función.
- **Logs de la Lambda:** una línea JSON por solicitud con `requestId`, ruta, código del SDL y estado. Nunca el cuerpo, los motivos ni las cabeceras.
- Sin secretos: el sitio no lleva claves; la URL de la API es pública por diseño (D-V02).

`prototipo/deploy/README.md`, para el dev: requisitos (AWS CLI y SAM CLI con credenciales del sandbox), qué crea la plantilla, `sam deploy --guided` con los parámetros, cómo construir el sitio con `VITE_RADAR_DATASET=sdl` y `VITE_RADAR_API_URL`, `aws s3 sync dist/ s3://<bucket> --delete` e invalidación de CloudFront, cómo agregar los conjuntos de los 5 SDL y sus códigos, cómo exportar al final (D-V09), cómo borrar todo (`sam delete`, vaciando antes el bucket; la tabla se borra con la pila) y una estimación de tiempo y de costo.

### V4. Interfaz

Textos exactos:

- **Franja de datos ficticios** (`FictitiousDataBanner`): «Todos los datos de este sitio son ficticios, generados para probar el prototipo. No corresponden a clientes, personas ni contratos reales.» `Alert` de antd `type="warning"`, `banner`, con ícono, sin botón de cerrar, `role="status"`, fija arriba (`position: sticky; top: 0`). Fondo y texto con los tokens de advertencia permitidos y contraste de al menos 4.5:1. Se muestra en todas las pestañas y estados, incluidos carga, error, sin acceso y enlace no válido.
- **Pantallas angostas:** con menos de 1024 px de ancho (`window.matchMedia("(max-width: 1023px)")`, que se escucha al cambiar), la franja agrega una segunda línea: «Este prototipo está pensado para usarse en computadora.».
- **ModuleHeader:** la etiqueta pasa de «Prototipo · datos de ejemplo» a «Prototipo».
- **Enlace no válido** (`InvalidLinkView`): «Este enlace no es válido. Pide tu enlace a quien te invitó.». No hay pestañas ni se llama a otras funciones del service.
- **Buscar propuestas:** junto al botón, en texto pequeño, «Simulado en el prototipo». Al terminar, `notification.success` con el mensaje «Búsqueda terminada: {n} {propuesta nueva | propuestas nuevas} para {cliente}.» y la descripción «En el prototipo la búsqueda es simulada: las propuestas ya están cargadas. En la versión final, esto analizaría los informes y bitácoras más recientes del cliente.».
- **Singular y plural:** `pluralize(n, singular, plural)` en `helpers.js`. Se usa en todos los textos con conteo armados en el código: el aviso de búsqueda y cualquier otro que se encuentre al revisar `helpers.js` y las vistas (se listan en el reporte de construcción).
- **Fechas:** se muestran en la zona horaria del navegador (`moment(iso).format("YYYY-MM-DD")`, que usa la hora local), no recortando el texto ISO, que es UTC.
- **Modales de motivo** (`ReasonModal` y `RatingReasonModal`): al pulsar «Guardar» el modal sigue abierto con `confirmLoading` hasta que el service responde. Si guarda, se cierra. Si falla, aparece `notification.error` y el modal sigue abierto con el texto escrito.
- **`buildSearch`** conserva `sdl` en todos los enlaces y cambios de pestaña, junto con `tab`, `client` y `rec`.

### V5. Criterios de aceptación

#### HU-V01 Aviso de datos ficticios

- **CA-V01** La franja de V4 aparece en todas las pestañas y estados (carga, lista, vacío, error, sin acceso y enlace no válido), sin botón de cerrar, con ícono y `role="status"`. El `ModuleHeader` dice «Prototipo» y ya no dice «datos de ejemplo».
- **CA-V02** Con menos de 1024 px aparece además «Este prototipo está pensado para usarse en computadora.»; con 1024 o más, no. Cambia sin recargar al cambiar el ancho.

#### HU-V02 Enlace por SDL

- **CA-V03** En modo `sdl`, `?sdl=T4K2Q8M1ZP` carga los clientes de `T4K2Q8M1ZP.json` y `?sdl=T9Q7W3R5XN` los de `T9Q7W3R5XN.json`.
- **CA-V04** Sin `?sdl=`, con un código de otro formato (por ejemplo `../x`, `abc1` o `ABCDEFG`) o con uno que no tiene archivo, se muestra `InvalidLinkView` y no se llama a ninguna función de datos. Con formato inválido no se hace ninguna petición de red.
- **CA-V05** `buildSearch` conserva `sdl` al cambiar de pestaña, al pulsar «Ver propuestas», al cambiar de cliente y al abrir o cerrar «Ajustar supuestos».
- **CA-V06** `validateDataset` con `requireFictitious: true` rechaza un conjunto sin `fictitious` o con `fictitious: false`; sin la opción, lo acepta.
- **CA-V07** El plugin del build falla si algún archivo de `datasets/sdl/` no trae `"fictitious": true`, no pasa `validateDataset` o tiene un nombre que no cumple el formato del código; si todos cumplen, los copia a `dist/data/sdl/`. El build sigue fallando si existe `fixtures/session.json`.

#### HU-V03 Guardar respuestas y uso

- **CA-V08** Con backend, cada guardado (clasificación, calificación, ajuste, búsqueda) envía su `PUT` y solo cambia la memoria si responde bien; si el backend falla, la vista muestra el error de guardado de hoy y el valor anterior.
- **CA-V09** Con backend, al abrir el sitio el service lee lo guardado y lo aplica: la pestaña «Propuestas y costo» muestra las clasificaciones, calificaciones y ajustes de antes, y Resumen los cuenta. Si la lectura falla, se ve el error con «Reintentar».
- **CA-V10** Se registran los eventos de V3.3 con sus campos y ninguno más; ninguno lleva motivos, textos de propuestas ni nombres de clientes. Un fallo al enviarlos no muestra nada al SDL.
- **CA-V11** Sin `VITE_RADAR_API_URL`, el portal no hace ninguna petición al backend (respuestas ni eventos) y se comporta como en la versión 4 (las pruebas de TC-F1-12 a TC-F1-97 siguen en verde).
- **CA-V12** La Lambda responde según V3.4: guarda y lee por código; rechaza con 404 un código fuera de `allowed-ids.json`, con 400 un cuerpo de más de 4 KB, JSON inválido, un id con otro formato, valores fuera de lista, motivos fuera de rango, ajustes inválidos y eventos con campos de más. Los 400 nombran el campo.
- **CA-V13** La Lambda no escribe en los logs cuerpos, motivos ni cabeceras; ante un error interno responde 500 con «No se pudo procesar la solicitud.» sin detalle técnico.
- **CA-V14** La exportación (D-V09) devuelve el CSV de V3.5 con BOM, el encabezado exacto, una fila por respuesta y por evento, y neutralización de fórmulas. No existe una ruta HTTP de exportación.
- **CA-V15** La plantilla define los recursos y parámetros de V3.6: bucket con acceso público bloqueado, CloudFront con OAC y HTTPS, CORS solo para el origen del sitio, límite de solicitudes, permisos de la Lambda solo sobre su tabla, logs con retención y TTL en la tabla. El README cubre los puntos de V3.6.
- **CA-V16** Con backend, «Resumen de la sesión» no muestra «Exportar resumen» ni «Exportar calificaciones del costo», y `beforeunload` no se registra aunque haya respuestas. Sin backend, los dos botones y el aviso siguen como en la versión 4.

#### HU-V04 Ajustes conocidos

- **CA-V17** Junto a «Buscar propuestas» se lee «Simulado en el prototipo»; el aviso al terminar tiene el mensaje y la descripción de V4, con «1 propuesta nueva» en singular, y el clic registra `search_clicked`.
- **CA-V18** Las fechas se muestran en la zona horaria del navegador: `2026-11-04T03:00:00.000Z` se ve como `2026-11-03` con `TZ=America/Panama`.
- **CA-V19** En los dos modales de motivo, si el guardado falla, el modal sigue abierto con el texto escrito; si guarda, se cierra.

### V6. Plan B (diseñado, no se construye sin confirmación)

Si el dev no puede montar el backend:

- **Eventos a Google Analytics 4**, con los mismos tipos y campos de V3.3, el código del SDL como propiedad de usuario (`user_properties.sdl_code`) y sin textos de propuestas, motivos ni nombres de clientes. Requiere un id de medición de GA4 en `VITE_RADAR_GA4_ID` y cargar el script de Google: se aparta de la corrección H-02 (sin fuente externa) y hay que ajustar la CSP de CloudFront.
- **Respuestas en `localStorage`**, con la clave `radar-mp:<código>`, para no perderlas al recargar. Se aparta de D-06 y D-C08 (nada en el almacenamiento del navegador); es aceptable porque los datos son ficticios. Al final de la semana, cada SDL tendría que exportar sus CSV, porque sus respuestas solo están en su navegador.
- Sin backend, el sitio igual se publica con la plantilla de V3.6 sin la API, la Lambda ni la tabla.

### V7. Seguridad

- **Clasificación PG-SDI-024:** desde la 5.1 se propone **GBM Sensitivo** (D-V21); la propuesta original de GBM Interno queda reemplazada. Lo confirma Seguridad o el dueño del sandbox (Q-V01).
- **Datos personales:** ninguno en el código, los conjuntos ni la tabla. Los motivos son texto libre: la ayuda pide no escribir nombres, y no se puede verificar. La relación código-persona queda fuera del repositorio y de AWS.
- **Entrada externa:** todo lo que llega a la Lambda se valida con lista blanca (V3.4). Los conjuntos se validan en el build y otra vez al cargarlos. El código del SDL se valida antes de armar una URL.
- **Salida:** los textos se siguen mostrando como texto plano; el CSV de exportación neutraliza fórmulas.
- **Secretos:** ninguno en el sitio ni en el repositorio. La Lambda usa su rol de IAM.
- **Comunicaciones:** HTTPS con TLS 1.2 o superior en CloudFront y en API Gateway; cabeceras de seguridad por política administrada.
- **Desviaciones declaradas:** D-V02 (sin autenticación), D-V04 (Lambda en lugar de la API del Hub), D-V06 (`fetch` en lugar de axios), D-V09 (exportación por invocación directa) y, solo si se activa, el plan B.
- **Revisión:** el subagente `proto-auditor` revisa el backend y la plantilla después de construir.

```mermaid
flowchart LR
    subgraph Z1[Zona 1: navegador del SDL]
        B[Portal con datos ficticios en memoria]
    end
    subgraph Z2[Zona 2: sandbox de AWS del equipo]
        CF[CloudFront + S3 privado: sitio y conjuntos ficticios]
        GW[API Gateway HTTP API con CORS y límite]
        L[Lambda: validación]
        D[(DynamoDB: respuestas y eventos por código)]
    end
    subgraph Z3[Zona 3: dev o Iván con IAM]
        X[Exportación CSV o JSON]
    end
    CF -->|HTTPS| B
    B -->|HTTPS, sin credenciales| GW --> L --> D
    X -->|aws lambda invoke| L
```

| ID | Pregunta | Responsable |
|---|---|---|
| Q-V01 | Clasificación del sitio, la tabla y las exportaciones (se propone GBM Sensitivo desde la 5.1, D-V21) y visto bueno para publicar en el sandbox (bloqueo 4 del seguimiento). | Iván Castillero, con Seguridad o el dueño del sandbox |
| Q-V02 | Si el sandbox permite crear CloudFront, API Gateway, Lambda y DynamoDB con la cuenta del dev, y en qué región. | Iván Castillero, con el dev (bloqueo 1) |
| Q-V03 | Quién borra la pila, el bucket, la tabla y las exportaciones al cerrar la validación, y con qué evidencia (se suma a Q-02). | Iván Castillero |

### V8. Puntos abiertos y avisos

| ID | Punto | Responsable |
|---|---|---|
| PA-V01 | Confirmar el plan B solo si el dev no puede montar el backend. | Iván Castillero |
| PA-V02 | Los 5 códigos de SDL y sus conjuntos de datos ficticios. | Iván Castillero y la sesión de datos |
| PA-10 | Se propone cerrarlo con D-V08. | Iván Castillero |

**Para la sesión de calculadora:** la versión 5 no cambia la lógica de costo ni sus textos. Toca `saveCostAdjustment` y `saveCostRating` solo para persistir (D-V05), `CostRatingSelect` y `RatingReasonModal` para conservar el motivo hasta guardar (CA-V19) y `CostSummarySection` para ocultar su botón con backend (D-V11). La Lambda copia las reglas de `validateAssumptions` (V3.4): si PA-C09 o PA-C07 las cambian, hay que actualizar las dos copias.

### V9. Revisión 5.1: correcciones de la auditoría de seguridad

Origen: auditoría del subagente `proto-auditor` sobre la versión 5 construida (2026-11-27). Prevalece sobre V1 a V8. Los códigos de prueba pasan a ser `T4K2Q8M1ZP` y `T9Q7W3R5XN` (D-V16); sus archivos se renombran, no se borran.

#### V9.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V14 | **Lista blanca de ids por código.** `prototipo/deploy/build-allowed-ids.mjs` lee `prototipo/web/datasets/sdl/*.json` y escribe `prototipo/backend/src/allowed-ids.json` con `{ "<CÓDIGO>": { "recommendations": [ids], "clients": [ids] } }`. La Lambda lo carga al arrancar y falla si falta o no tiene ningún código. Los códigos válidos son sus claves: se retira `SDL_CODES` y el parámetro `SdlCodes`. Un `recId` o `clientId` que no está en la lista de ese código da 404 «El recurso no existe.». El archivo queda fuera de git. | Hallazgo 1: hoy cada id inventado crea un elemento nuevo sin límite. Además los códigos ya no quedan en `samconfig.toml` ni en la consola de CloudFormation (hallazgo 7). |
| D-V15 | **Tope de eventos y fechas acotadas.** Cada código tiene un contador (`pk SDL#<code>`, `sk COUNTER#events`) que se incrementa con `UpdateItem` condicional; con 5000 eventos, `POST /events` responde 429 «Se alcanzó el límite de eventos.» y no guarda (el portal lo ignora, como cualquier falla de eventos). `occurredAt` y `searchedAt` deben estar a menos de 24 horas de la hora del servidor; si no, 400. | Hallazgo 1. Con D-V14 y D-V15, un código tiene como máximo unos 5000 eventos y 4 respuestas por id de su conjunto. |
| D-V16 | **Códigos de 10 a 12 caracteres** `A-Z` y `0-9`, generados con `crypto.randomInt` (comando en el README), sin prefijos comunes. Se actualiza la regla en el service, en el plugin del build y en la Lambda. | Hallazgo 4: con 4 caracteres se pueden enumerar en minutos por unos 2 USD. |
| D-V17 | **Límites de abuso.** La Lambda HTTP lleva `ReservedConcurrentExecutions` desde el parámetro `ReservedConcurrency` (por defecto 5; con 0 no se fija, para cuentas del sandbox con poca concurrencia). La ruta `POST /sdl/{code}/events` tiene su propio límite: 2 por segundo, ráfaga de 5. Un presupuesto de AWS Budgets de 10 USD al mes avisa por correo si se da el parámetro opcional `BudgetEmail`; sin él, no se crea. El README explica que el límite de la etapa aplica a cada ruta y estima el costo con abuso. | Hallazgo 3. |
| D-V18 | **Protección de la tabla:** `DeletionPolicy: Retain`, `UpdateReplacePolicy: Retain` y recuperación a un punto en el tiempo. `sam delete` deja la tabla; el README indica borrarla a mano después de exportar. | Hallazgo 5: un cambio de parámetro o un `sam delete` antes de exportar hoy borra todas las respuestas. |
| D-V19 | **Política de cabeceras propia** en CloudFront: las de la política administrada (HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) más `Content-Security-Policy: default-src 'self'; connect-src 'self' <URL de la API>; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`. `'unsafe-inline'` en estilos lo exige antd 3. | Hallazgo 6; guía 9.9. |
| D-V20 | **Exportación en una función aparte** (`ExportFunction`, 512 MB, 60 s, sin evento HTTP) que escribe el archivo en un bucket privado de exportaciones (acceso público bloqueado, SSE-S3, `DeletionPolicy: Retain`) y devuelve `{ bucket, key }`. Se descarga con `aws s3 cp`. Solo ella tiene `dynamodb:Scan` y `s3:PutObject` sobre ese bucket; la función HTTP pierde `Scan`. El README da además el respaldo `aws dynamodb scan --table-name <tabla> --output json`. Reemplaza el cuerpo de D-V09 (la idea de invocación directa sin ruta HTTP se mantiene). | Hallazgos 2 y 15: la respuesta síncrona se limita a 6 MB y la función HTTP tenía un permiso que no usaba. |
| D-V21 | **Clasificación propuesta: GBM Sensitivo** (reemplaza la propuesta de V7). La tabla guarda uso y motivos de empleados identificables por su código. **Fin declarado:** los datos sirven para evaluar el prototipo (ASM-01 y ASM-02), no el desempeño de las personas; no se comparten con sus líderes por persona. | Hallazgo 8; guía 9.11 («ante la duda, el más alto»). Sigue abierta en Q-V01. |
| D-V22 | **TLS con el certificado por defecto de CloudFront:** sin un dominio propio no se puede fijar TLS 1.2 como mínimo en CloudFront; el tráfico es siempre HTTPS y los navegadores actuales no negocian TLS 1.0 ni 1.1. Se declara como desviación del prototipo. La API usa el TLS de API Gateway. Reemplaza «TLS 1.2 como mínimo» de V3.6 para CloudFront. | Reporte de construcción y auditoría. Evita pedirle al dev un dominio y un certificado. |
| D-V23 | **Endurecimiento de la entrada en la Lambda:** exige `content-type` que empiece con `application/json` en `PUT` y `POST` (si no, 400); mide el cuerpo antes de decodificar base64 (como máximo 5464 caracteres codificados); los números de los ajustes no pasan de 1,000,000,000; el motivo debe ser UTF-8 bien formado (`isWellFormed`), se normaliza a NFC y se le quitan los caracteres de control y de dirección (U+0000 a U+001F salvo salto de línea, U+007F, U+202A a U+202E y U+2066 a U+2069) antes de medir su largo. Cada línea de log lleva `level`. | Hallazgos 9, 10, 11 y 14. El código del SDL se conserva en los logs (V3.6): es un seudónimo, no una sesión; se declara. |
| D-V24 | **Portal:** `validateDataset` exige que los ids de clientes y propuestas cumplan `/^[A-Za-z0-9_-]{1,40}$/`; las rutas del backend se arman con `encodeURIComponent`; al aplicar lo guardado (`applyStoredAnswers`) se descartan ids que no están en el conjunto, valores fuera de lista y ajustes que no pasan `validateAssumptions`. | Hallazgos 12 y 13. `validateAssumptions` solo se usa; no cambia. |
| D-V25 | **Paquete y repositorio:** `CodeUri` apunta a `prototipo/backend/src/` (sin pruebas). `.gitignore` agrega `deploy/samconfig.toml`, `deploy/.aws-sam/`, `backend/src/allowed-ids.json`, `salida*.json` y `radar-mp-export-*`. | Hallazgos 7 y 16. |
| D-V26 | **Subtítulo de Resumen con backend:** «Señales de ASM-01 a partir de sus clasificaciones. Sus respuestas se guardan solas.». Sin backend, el texto de la versión 4. | Con backend no hay nada que exportar (D-V11). |

#### V9.2 Criterios de aceptación nuevos o que cambian

- **CA-V12 (5.1)** Además de lo de V3.4: 404 con un `recId` o `clientId` que no pertenece al código; 400 sin `content-type` JSON, con `occurredAt` o `searchedAt` a más de 24 horas, con un número mayor que 1,000,000,000 o con un motivo mal formado; el motivo se guarda normalizado y sin caracteres de control ni de dirección.
- **CA-V14 (5.1)** La exportación la hace `ExportFunction`: escribe el CSV o el JSON en el bucket de exportaciones y devuelve `{ bucket, key }`; la función HTTP no exporta ni tiene `Scan`.
- **CA-V15 (5.1)** La plantilla cumple D-V14 a D-V20, D-V22 y D-V25: sin parámetro `SdlCodes`; `ReservedConcurrency` y `BudgetEmail` con sus condiciones; límite propio de la ruta de eventos; tabla con `Retain` y recuperación a un punto en el tiempo; política de cabeceras propia con la CSP; bucket de exportaciones privado; `CodeUri` en `src/`. El README cubre los pasos nuevos: generar los códigos, `build-allowed-ids.mjs` antes de `sam build`, descargar la exportación, el respaldo con `scan` y borrar la tabla a mano.
- **CA-V20** Con 5000 eventos de un código, el siguiente `POST /events` responde 429 sin guardar; otro código no se ve afectado.
- **CA-V21** `build-allowed-ids.mjs` produce el archivo de D-V14 a partir de los conjuntos; falla si un conjunto no pasa `checkFictitiousDatasets`. La Lambda no arranca sin el archivo.
- **CA-V22** `validateDataset` rechaza ids con otro formato; el portal codifica los ids en las rutas; `applyStoredAnswers` descarta lo que no corresponde al conjunto.
- **CA-V23** Con backend, el subtítulo de Resumen es el de D-V26.

#### V9.3 Pendientes que no cambian aquí

- **Franja de datos ficticios:** usa menta y azul oscuro porque la paleta de la guía no tiene un color de advertencia. Si se quiere más visible, se decide aparte.
- **La tabla de «Propuestas y costo» no cabe a 1024 px** (la columna «Tu evaluación» queda cortada). Viene de la versión 4 y es de la pestaña compartida con la sesión de calculadora; se anota para las dos sesiones.
- **Para la sesión de calculadora:** la Lambda limita los supuestos a 1,000,000,000 y `validateAssumptions` no; el panel puede aceptar un valor que el backend rechaza con el error de guardado. Si se quiere el mismo tope en pantalla, es un cambio de la sección 9.

### V10. Revisión 5.2: correcciones de la segunda auditoría

Origen: segunda pasada del subagente `proto-auditor` sobre la 5.1 construida (2026-11-27). Prevalece sobre V1 a V9.

#### V10.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V27 | **Runtime `nodejs22.x`** en las dos funciones (reemplaza Node 20 de D-V04). El código no cambia: `isWellFormed` y el AWS SDK v3 del runtime siguen disponibles. El README pide confirmar en la página de runtimes de AWS que sigue con soporte el día del despliegue. | Node 20 llegó al fin de vida el 30 de abril de 2026; AWS deja de permitir crear y actualizar funciones con runtimes retirados. Guía 9.10. |
| D-V28 | **Eventos sin pérdida silenciosa.** La ruta `POST /sdl/{code}/events` sube a 5 por segundo con ráfaga de 20 (reemplaza 2 y 5 de D-V17; el costo lo siguen acotando el tope por código y la concurrencia reservada). El portal reintenta una sola vez un evento que recibe 429 o falla por red, después de 2 segundos; si vuelve a fallar, lo descarta sin avisar (D-V07). La Lambda registra los 4xx y 429 con `level: "warn"`. La HTTP API guarda logs de acceso con `requestId`, `routeKey`, `status` y hora, sin IP ni agente de usuario, con retención de 30 días. | Hallazgos B-2 y B-12: un límite de 2 y 5 se pasa con dos SDL que abren el sitio a la vez, y los 429 no se veían. |
| D-V29 | **Borrado real de la tabla.** El README indica, después de exportar: desactivar la recuperación a un punto en el tiempo (`aws dynamodb update-continuous-backups ... PointInTimeRecoveryEnabled=false`) y luego borrar la tabla. Si se omite el primer paso, AWS guarda un respaldo 35 días: se declara como la retención máxima. | Hallazgo B-3; guía 9.8 (borrado documentado). Afecta la evidencia de Q-V03. |
| D-V30 | **Buckets:** el de exportaciones vence sus objetos a los 120 días (regla de ciclo de vida, igual que el TTL de la tabla). Los dos buckets niegan cualquier acceso sin TLS (`aws:SecureTransport` igual a `false`). | Hallazgo B-4; guía 9.8 y 9.9. |
| D-V31 | **Códigos de prueba fuera del despliegue real.** `build-allowed-ids.mjs --release` falla, nombrando el archivo, si encuentra `T4K2Q8M1ZP.json` o `T9Q7W3R5XN.json`. El README usa `--release` en el despliegue para los SDL e indica mover esos dos archivos fuera de `datasets/sdl/` (no borrarlos) antes de construir el sitio. | Hallazgo B-5: los códigos de prueba son públicos en el repositorio. |
| D-V32 | **CSP con la URL exacta de la API** por medio de una etiqueta `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' <origen de VITE_RADAR_API_URL>">` que el plugin del build agrega a `index.html` cuando la variable existe. El build falla si la variable no es una URL `https://` válida. La cabecera de CloudFront conserva el comodín regional (por la dependencia circular de la plantilla), `frame-ancestors 'none'` y agrega `form-action 'none'`. El navegador aplica las dos políticas: queda la URL exacta. Servir la API bajo el mismo dominio queda para el MVP. | Desviación de D-V19 informada en la construcción; hallazgos C y B-15. |
| D-V33 | **El portal guarda solo campos conocidos de lo que lee del backend:** `{ classification, reason }` y `{ rating, reason }`, con `reason` solo si es texto de 300 caracteres o menos; si no, `null`. | Hallazgo B-8. |
| D-V34 | **Ids de los eventos contra la lista blanca:** `recommendationId` y `clientId` de un evento deben pertenecer al código; si no, 404 «El recurso no existe.», como en las rutas (D-V14). | Hallazgo B-9. |
| D-V35 | **Limpieza del motivo igual en los dos lados.** La Lambda y el service quitan todo carácter de las categorías Unicode de control y formato (`/[\p{Cc}\p{Cf}\u2028\u2029]/gu`) salvo el salto de línea, normalizan a NFC y recortan antes de medir. Reemplaza la lista de D-V23. Así, un motivo que pasa en pantalla pasa en el backend. | Hallazgo B-10. En el service se aplica a los motivos de clasificación y de calificación del costo; no cambia ninguna regla de costo. |
| D-V36 | **La hora de la búsqueda la pone el servidor.** `PUT /sdl/{code}/searches/{clientId}` acepta un cuerpo vacío (`{}`), ignora cualquier `searchedAt` del cliente, guarda la hora de la Lambda y la devuelve; el portal muestra la que devuelve el backend. Sin backend, como hoy. | Hallazgo B-11: un equipo con la hora desfasada veía fallar la búsqueda. |
| D-V37 | **Exportaciones fuera del repositorio.** El README descarga a `~/radar-mp-exports/` y el `.gitignore` de la raíz del repositorio agrega `*.csv`, `salida*.json` y `radar-mp-export-*`. | Hallazgo B-13. |

#### V10.2 Criterios de aceptación nuevos o que cambian

- **CA-V15 (5.2)** La plantilla cumple además D-V27 a D-V30: `nodejs22.x`, límite de eventos 5 y 20, logs de acceso con su formato y retención, vencimiento de exportaciones a 120 días y políticas que niegan acceso sin TLS en los dos buckets; la CSP de la cabecera incluye `form-action 'none'`. El README cubre D-V27, D-V29, D-V31 y D-V37.
- **CA-V24** Un evento que recibe 429 o falla por red se reintenta una vez a los 2 segundos; si falla de nuevo, se descarta sin aviso y sin más reintentos.
- **CA-V25** `build-allowed-ids.mjs --release` falla con los códigos de prueba presentes; sin `--release`, los acepta.
- **CA-V26** Con `VITE_RADAR_API_URL`, el `index.html` del build lleva la etiqueta `<meta>` con el origen exacto de la API; sin la variable, no la lleva; con una URL que no es `https://`, el build falla.
- **CA-V27** `applyStoredAnswers` descarta campos desconocidos y motivos que no son texto o pasan de 300 caracteres.
- **CA-V28** Un evento con `recommendationId` o `clientId` ajeno al código responde 404 y no se guarda ni cuenta en el tope.
- **CA-V29** El service y la Lambda limpian el motivo con la misma regla (D-V35); un motivo con U+200B, U+FEFF o U+2028 se guarda sin esos caracteres en los dos lados.
- **CA-V30** La búsqueda guarda y muestra la hora del servidor aunque el cliente mande otra.

## 11. Revisión 5.3: la calculadora se entiende sola

Pedido de Iván Castillero (2026-11-30): en la pestaña «Propuestas y costo» no se entendía qué son los montos («≈ 1,500 USD, ¿se pierden, se invierten, se ofrecen?»), qué mide la probabilidad («¿probabilidad de qué?») ni qué cubre cada categoría. La 5.3 cambia **textos y cómo se presentan los números**. No cambia los supuestos, las categorías, el balance ni el CSV. Prevalece sobre las secciones 9 y 10 donde las contradice. La hace la sesión de la calculadora, en la rama `feat/calculadora-textos-5-3`, que parte de la 5.2.

### 11.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-C23 | **Columnas con nombre propio.** «Si no se actúa» pasa a ser «Pérdida esperada si no se actúa (12 meses)» y «Si se actúa», «Inversión para actuar». «Propuesta», «Balance» y «Tu evaluación» no cambian. El panel de ajuste usa los mismos nombres en su resultado. | El nombre dice qué es el número: una pérdida promedio del cliente o lo que cuesta hacer la propuesta. |
| D-C24 | **Desglose de la pérdida esperada.** `calculateCost` agrega `failure: { probability: { low, central, high }, impact: { low, central, high } | null }`, donde `probability` son los valores del supuesto (el central es su punto medio) e `impact` es lo que le costaría al cliente si la falla ocurre: `downtimeHours × hourlyCost + otherCosts`, sin redondear la probabilidad. Sin costo por hora, `impact` es `null`. La celda muestra la línea «Probabilidad de que ocurra: {p} · Si ocurre: {impacto}». Sin costo por hora, solo «Probabilidad de que ocurra: {p}». | La pérdida esperada es probabilidad × costo si ocurre. Mostrar los dos factores la vuelve entendible y deja ver los riesgos poco probables pero graves, que el promedio esconde. |
| D-C25 | **Rango con palabras.** «entre {bajo} y {alto} USD» pasa a ser «Escenario bajo: {bajo} USD · alto: {alto} USD», en las dos columnas de costo y en el panel. | «Entre» no decía de dónde salen los extremos. |
| D-C26 | **Ayuda en cada supuesto.** Cada uno de los nueve campos del panel lleva una ayuda de una línea (`Form.Item` con `extra`). La probabilidad pasa a llamarse «Probabilidad de que ocurra la falla en 12 meses (%)». La tabla de supuestos agrega la columna «Qué cubre», con la descripción de cada categoría, y debajo de la tabla, «Qué significa cada columna», con las mismas ayudas. Las descripciones viven en `helpers.js` (`TEXTS.cost.categoryDescriptions`), no en el conjunto de datos. | No se cambia el contrato de datos con los skills ni con el backend. |
| D-C27 | **«Cómo leer esta tabla».** Junto a «Ver la tabla de supuestos», un enlace abre un `Popover` con la guía de 7 puntos de la sección 11.3. No registra eventos. | La guía está a un clic, sin ocupar espacio en la tabla. |
| D-C28 | **Balance y GBM con los nombres nuevos.** El tooltip del balance compara la pérdida esperada con la inversión y agrega lo que costaría la falla si ocurre. La línea de GBM dice «Para GBM: ≈ {monto} esperados en horas extra». | Mismo vocabulario en toda la pantalla. |

### 11.2 Contratos

**`calculateCost(assumptions)`** agrega `failure`, y lo demás no cambia:

```text
failure.probability = { low: probability[0], central: m(probability), high: probability[1] }
failure.impact.low/high = downtimeHours[i] × hourlyCost[i] + otherCosts[i]       (null sin hourlyCost)
failure.impact.central  = Math.round(m(downtimeHours) × m(hourlyCost) + m(otherCosts))
```

Se cumple, salvo el redondeo, que `clientCost.central = m(probability) × failure.impact.central / 100`. Con la tabla de `demo.json` y `hourlyCost` de `[400, 1200]`: en `unsupported_product`, `probability` es 10 – 20 – 30 e `impact` es 1,600 – 7,400 – 16,400. En `recurring_failure`, 40 – 55 – 70 y 800 – 3,450 – 7,700. En `data_loss`, 5 – 12.5 – 20 y 4,200 – 18,300 – 38,800.

**Formatos nuevos** (`calculate-cost.js`):

| Función | Entrada | Salida |
|---|---|---|
| `formatApproxPercent(p)` | `20`, `12.5`, `55` | `"≈ 20 %"`, `"≈ 12.5 %"`, `"≈ 55 %"` (entero si lo es; si no, un decimal) |
| `formatScenarioUsd({ low, high })` | `{ low: 160, high: 4920 }` | `"Escenario bajo: 160 USD · alto: 4,920 USD"` |

`formatBetweenUsd` se retira. El service, el CSV, los eventos y el backend no cambian.

### 11.3 Textos exactos

**Columnas:** «Propuesta», «Pérdida esperada si no se actúa (12 meses)», «Inversión para actuar», «Balance», «Tu evaluación».

**Celda de pérdida esperada** (en este orden):
1. «≈ {central} USD»
2. «Probabilidad de que ocurra: {p} · Si ocurre: {impacto}» (sin costo por hora: «Probabilidad de que ocurra: {p}»). `{p}` usa `formatApproxPercent` y `{impacto}`, `formatApproxUsd`.
3. «Escenario bajo: {bajo} USD · alto: {alto} USD»
4. «Para GBM: ≈ {monto} esperados en horas extra»
5. La categoría, «Ajustar supuestos» y «Ajustada», sin cambios.

Sin costo por hora, la línea 1 sigue siendo «Falta el costo por hora del cliente» y la línea 3 no aparece.

**Celda de inversión:** «≈ {central} USD» y «Escenario bajo: {bajo} USD · alto: {alto} USD».

**Tooltip del balance:** «Compara la pérdida esperada para el cliente si no se actúa (≈ {A}) con la inversión para actuar (≈ {B}): {N} veces. Si la falla ocurre, al cliente le costaría ≈ {C}. Cada valor usa el punto medio de cada supuesto. Las horas extra de GBM no entran en el balance.» Sin cociente, la frase de las veces termina en «(≈ {B}).». El texto sin costo por hora no cambia.

**Enlace y guía «Cómo leer esta tabla»** (`Popover`, lista numerada):
1. «Pérdida esperada si no se actúa: lo que el cliente perdería en promedio en 12 meses si no hace nada. Es la probabilidad de la falla por lo que costaría si ocurre.»
2. «Si ocurre: lo que le costaría al cliente la falla el día que pase. Sirve para hablar de riesgos poco probables pero graves.»
3. «Inversión para actuar: lo que cuesta hacer la propuesta, en horas de trabajo y compras.»
4. «Balance: compara la pérdida esperada con la inversión. «Actuar cuesta más» no quiere decir que no convenga: mire también cuánto costaría si ocurre.»
5. «Escenario bajo y alto: el resultado con todos los supuestos en su valor más bajo o más alto. Un rango muy amplio indica que el supuesto necesita calibrarse.»
6. «Para GBM: lo que GBM gastaría en promedio en horas extra si ocurre la falla. No entra en el balance.»
7. «Todas las cifras son de ejemplo hasta que el negocio valide la tabla de supuestos.»

**Panel «Ajustar supuestos»:**
- Resultado: «Pérdida esperada si no se actúa (12 meses)», «Inversión para actuar» y «Balance», con las celdas de arriba.
- Campos y ayudas (la ayuda va debajo de cada campo):

| Campo | Ayuda |
|---|---|
| «Probabilidad de que ocurra la falla en 12 meses (%)» | «Si no se actúa, qué tan probable es que en 12 meses pase lo que dice la frase de riesgo. Por ejemplo, 5 – 20 es entre 1 de cada 20 y 1 de cada 5.» |
| «Horas de caída (h)» | «Cuánto tiempo estaría caído o degradado el servicio del cliente si la falla ocurre.» |
| «Costo por hora de caída del cliente (USD/h)» | «Lo que le cuesta al cliente una hora sin servicio: ventas perdidas o personal sin poder trabajar. Es un dato de cada cliente.» |
| «Otros costos directos (USD)» | «Gastos únicos del cliente si la falla ocurre: recuperar datos, repuestos urgentes o multas.» |
| «Horas extra de GBM (noches y fines de semana) (h)» | La ayuda de la versión 4, sin cambios. |
| «Tarifa de horas extra de GBM (USD/h)» | «Lo que le cuesta a GBM cada hora extra.» |
| «Horas para actuar (h)» | «Horas de trabajo para hacer la propuesta.» |
| «Tarifa de ejecución (USD/h)» | «Lo que se cobra al cliente por cada hora de trabajo, o lo que consume de su bolsa de horas.» |
| «Equipo o licencia (USD)» | «Compras necesarias para hacer la propuesta: equipo, licencias o renovaciones.» |

**Tabla de supuestos:**
- Columnas: «Categoría», «Qué cubre», «Probabilidad de que ocurra la falla (12 meses)», «Horas de caída», «Otros costos directos», «Horas extra de GBM», «Horas para actuar», «Equipo o licencia». Las celdas conservan su unidad. Ancho del modal: 1200 px.
- Debajo de la tabla, «Qué significa cada columna»: una lista con el nombre de cada columna de supuestos y su ayuda.
- «Qué cubre» de cada categoría:

| Categoría | Qué cubre |
|---|---|
| Producto fuera de soporte | «Sistema, firmware o producto sin soporte del fabricante, o que lo pierde en 6 meses. Se costea una falla sin parche ni ayuda del fabricante.» |
| Falla recurrente en bitácoras | «Dos o más incidentes con la misma causa. Se costea que vuelva a pasar.» |
| Riesgo de pérdida de datos | «Respaldos que fallan o datos sin protección. Se costea perder datos y recuperarlos.» |
| Componente crítico sin redundancia | «Una sola pieza sostiene el servicio. Se costea que esa pieza falle y el servicio se caiga.» |
| Hallazgo repetido sin atender | «Un hallazgo que aparece en tres o más informes. Se costea la falla que anuncia.» |
| Capacidad al límite | «Disco, memoria o licencias al 80 % o más. Se costea que se llene y el servicio se degrade o se detenga.» |
| Vencimiento próximo | «Certificado, licencia o garantía que vence en menos de 90 días. Se costea que venza.» |
| Pendiente abierto en bitácora | «Una solicitud o tarea que sigue sin cerrarse. Se costea un problema menor.» |
| Hallazgo confirmado por incidente | «Un incidente aislado cuya causa coincide con un hallazgo. Se costea que se repita.» |
| Otro hallazgo del preventivo | «Cualquier otro hallazgo que pide una acción. Se costea un riesgo bajo y general.» |
| Mejora sugerida | «Buenas prácticas, documentación u optimización. No se calcula.» |

### 11.4 Criterios de aceptación nuevos o que cambian

- **CA-C25** `calculateCost` devuelve `failure` según la sección 11.2. En las 11 categorías, `Math.round(m(probability) × impact.central / 100)` queda a 1 USD o menos de `clientCost.central`. Sin costo por hora, `failure.impact` es `null` y `failure.probability` sigue viniendo.
- **CA-C26** `formatApproxPercent` y `formatScenarioUsd` dan las salidas de la sección 11.2.
- **CA-C27** La tabla tiene las cinco columnas de la sección 11.3. En r01 de Cliente Alfa, la pérdida esperada muestra, en orden, «≈ 1,500 USD», «Probabilidad de que ocurra: ≈ 20 % · Si ocurre: ≈ 7,400 USD», «Escenario bajo: 160 USD · alto: 4,920 USD» y «Para GBM: ≈ 120 USD esperados en horas extra». La inversión muestra «≈ 3,200 USD» y «Escenario bajo: 800 USD · alto: 5,800 USD». En r06 de Cliente Beta (sin costo por hora) se ve «Probabilidad de que ocurra: ≈ 20 %», sin «Si ocurre» ni escenario del cliente.
- **CA-C28** El panel usa los nombres de columna en su resultado y muestra los nueve campos con la etiqueta y la ayuda de la sección 11.3.
- **CA-C29** «Cómo leer esta tabla» abre un `Popover` con los 7 puntos, en orden, y no llama al service ni registra eventos.
- **CA-C30** La tabla de supuestos tiene las columnas de la sección 11.3, «Qué cubre» con el texto de cada una de las 11 categorías y la lista «Qué significa cada columna».
- **CA-C31** El tooltip del balance usa el texto de la sección 11.3. En r02 de Cliente Alfa dice «(≈ 1,900 USD)», «(≈ 1,500 USD)», «1.3 veces» y «al cliente le costaría ≈ 3,500 USD».
- **CA-C32** Las pruebas de la versión 5.2 siguen en verde, salvo los textos que cambian aquí (marcados «(5.3)» en la matriz). Ninguna etiqueta dice «fuera de horario» (CA-C24); la ayuda de horas extra sí puede decirlo.

## 12. Revisión 5.4: sin desborde y sin veredicto de balance

Pedido de Iván Castillero (2026-11-30). La hace la sesión de la calculadora en la rama `feat/calculadora-5-4`, que parte de `feat/v5-semana-de-uso` con la 5.3 (`48e47cd`). Prevalece sobre las secciones 9 a 11 donde las contradice. No cambia el cálculo, el service, el CSV, los eventos ni el backend.

### 12.1 Diagnóstico (medido el 2026-11-30)

| Dónde | 1024 px | 1280 px | 1440 px | 1920 px | Causa |
|---|---|---|---|---|---|
| Recuadro de resultado del panel «Ajustar supuestos» | sale 129 px | sale 129 px | sale 129 px | sale 129 px | El panel mide 480 px. El nombre «Pérdida esperada si no se actúa (12 meses)» ocupa su propia columna (309 px) y la celda tiene un ancho mínimo de 220 px (5.3). |
| Celdas de costo de la tabla | sale 52 px | sale 20 px | bien | bien | El ancho mínimo de 220 px de la celda es mayor que el ancho que antd le da a la columna. |

### 12.2 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-C29 | **El texto se acomoda dentro de su recuadro.** En el panel, el resultado pasa a una sola columna: cada nombre arriba y su valor debajo. La celda de costo pierde el ancho mínimo y parte las líneas largas (`overflow-wrap: anywhere`). En la tabla, cada columna tiene un ancho fijo (`COLUMN_WIDTHS` en `ProposalsTab.jsx`): Propuesta 280, Pérdida esperada 240, Inversión 200 y Tu evaluación 220. `scroll.x` es la suma, 940: si la tarjeta es más angosta, la tabla se desplaza de lado y ninguna celda se encima sobre la siguiente. | Diagnóstico de la sección 12.1. |
| D-C30 | **El balance sale de la tabla y queda como dato interno neutro** (opción 3 elegida por Iván Castillero). Se quitan la columna «Balance» y `BalanceTag` (al scratchpad de la sesión, sin borrarlo). En el panel «Ajustar supuestos», la fila «Balance» se reemplaza por «Pérdida esperada ÷ inversión», con un número sin palabras de veredicto y una explicación. Ninguna pantalla dice «No actuar cuesta más», «Actuar cuesta más» ni «Parecido». `calculateCost` sigue calculando `balance`, y el CSV conserva `balance` y `balance_ratio` para el análisis. | La etiqueta se leía mal en los dos sentidos: parecía que a GBM le convenía que el cliente no actuara, o que el cliente no debía hacer nada. Hoy solo la ve el SDL, y nunca se mostrará al cliente. |
| D-C31 | **Guía ajustada.** El punto 4 de «Cómo leer esta tabla» explica la proporción del panel en lugar del balance. | La guía debe coincidir con la pantalla. |

### 12.3 Textos exactos

- **Columnas de la tabla:** «Propuesta», «Pérdida esperada si no se actúa (12 meses)», «Inversión para actuar», «Tu evaluación».
- **Panel, resultado** (una columna, en este orden):
  - «Pérdida esperada si no se actúa (12 meses)» y su celda (5.3).
  - «Inversión para actuar» y su celda (5.3).
  - «Pérdida esperada ÷ inversión».
- **Proporción en el panel:**
  - **Con cociente:** el número con `formatRatio` (por ejemplo «1.3») y debajo «Por cada 1 USD de inversión, la pérdida esperada es de ≈ {N} USD. Si la falla ocurre, al cliente le costaría ≈ {C}. Es un dato para analizar, no una recomendación.»
  - **Sin costo por hora:** «No se puede calcular: falta el costo por hora del cliente.»
  - **Con inversión en 0:** «No se puede calcular: la inversión es 0.»
- **Punto 4 de la guía:** «Pérdida esperada ÷ inversión (en «Ajustar supuestos»): cuántos USD de pérdida esperada hay por cada USD de inversión. Es un dato para analizar, no una recomendación: mire también cuánto costaría si ocurre.»

### 12.4 Criterios de aceptación nuevos o que cambian

- **CA-C33** El resultado del panel es una sola columna (`radar-mp-cost-result--stacked`): cada `dt` precede a su `dd` y ocupan todo el ancho. La celda de costo no tiene ancho mínimo y parte el texto. Ningún texto del resultado sale del recuadro en 1024, 1280, 1440 ni 1920 px (verificación en el navegador, sección 12.5).
- **CA-C34** La tabla tiene las cuatro columnas de la sección 12.3, cada una con el ancho de `COLUMN_WIDTHS`, y `scroll.x` es igual a la suma de esos anchos. Ninguna celda de costo sale de su columna en 1024, 1280, 1440 ni 1920 px (verificación en el navegador).
- **CA-C35** En la tabla no aparecen «Balance», «No actuar cuesta», «Actuar cuesta más» ni «Parecido», y no se monta `BalanceTag`. En el panel de r02 de Cliente Alfa se lee «Pérdida esperada ÷ inversión», «1.3» y el texto de la sección 12.3 con «≈ 1.3 USD» y «≈ 3,500 USD». En r06 de Cliente Beta se lee «No se puede calcular: falta el costo por hora del cliente.».
- **CA-C36** El punto 4 de «Cómo leer esta tabla» es el texto de la sección 12.3.
- **Retirados:** CA-C23 y CA-C31 (etiqueta y tooltip del balance). CA-C03, CA-C04, CA-C06 y CA-C09 dejan de exigir la columna «Balance». La función `getBalance` y los valores de la sección C4.1 no cambian.

### 12.5 Verificación del desborde

jsdom no calcula el tamaño real de los elementos en pantalla, así que las pruebas automáticas verifican la estructura (CA-C33 y CA-C34). La medición real se hace en el navegador, en 1024, 1280, 1440 y 1920 px, con el panel abierto en r02 de Cliente Alfa del conjunto `T4K2Q8M1ZP`: el `scrollWidth` del recuadro de resultado debe ser igual a su `clientWidth`, y el borde derecho de cada línea de una celda de costo no debe pasar el de su columna. El resultado se registra en el reporte de construcción. Una prueba automática en un navegador real necesitaría instalar Playwright, y eso queda fuera hasta que Iván lo apruebe (D-09).

## 13. Revisión 5.5: barra de búsqueda y filtros

Pedido de Iván Castillero (2026-11-30): el interruptor «Solo prioridad alta» queda en medio de la pantalla de «Propuestas y costo». Se pide una barra arriba para buscar clientes por nombre, filtrar por país y por prioridad, y ordenar por propuestas más o menos recientes. La 5.5 la hace la sesión de plataforma, en la rama `feat/portal-filtros-5-5`, que parte de la 5.4 (`7033e90`). Prevalece sobre las secciones 1 a 12 donde las contradice. No cambia la calculadora (supuestos, cálculo, columnas de costo), el backend salvo el evento nuevo, ni el CSV.

### 13.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V38 | **Cada pestaña filtra lo suyo.** «Mis clientes» lleva la búsqueda por nombre y el filtro por país, porque son datos del cliente. «Propuestas y costo» lleva la prioridad y el orden, porque son datos de la propuesta, y su selector de cliente permite escribir para buscar por nombre. El filtro por país no limita ese selector. | Un filtro de prioridad en «Mis clientes» o uno de país en «Propuestas y costo», que muestra un solo cliente, no tendría efecto visible. |
| D-V39 | **La barra va arriba de cada pestaña**, debajo del título y del subtítulo, en una sola fila que se acomoda en dos en pantallas angostas. El interruptor «Solo prioridad alta» se retira; lo reemplaza el filtro de prioridad. | Es el pedido: un solo lugar, predecible, para buscar y filtrar. |
| D-V40 | **Los filtros se conservan al cambiar de pestaña y de cliente, pero no al recargar.** Viven en el estado de `Index` (`filters` y `onFiltersChange`), no en la URL ni en el almacenamiento del navegador. Al recargar vuelven a los valores por defecto. | Así el SDL no pierde su búsqueda al ir y volver. Fuera de la URL, los nombres de clientes que escribe no quedan en el historial ni en registros de acceso. |
| D-V41 | **País del cliente en el contrato.** Cada cliente lleva `country`, un código ISO 3166-1 alfa-2 de la lista `COUNTRIES` (sección 13.2). Es obligatorio en el modo `sdl` y en los conjuntos que revisa el build, y opcional en `demo` y `session`, para no romper los `session.json` existentes. Si viene, tiene que estar en la lista. «Mis clientes» agrega la columna «País». | Se necesita para filtrar. Un código fijo evita variantes como «Panama» y «Panamá». |
| D-V42 | **Fecha de una propuesta = la de su fuente más reciente.** No existe una fecha propia de la propuesta. `getRecommendations` agrega a cada una `latestSourceDate`: la mayor `sources[].date` que no sea `null`, o `null` si ninguna tiene fecha. El orden «Más recientes primero» y «Menos recientes primero» usa esa fecha, y en los dos órdenes las propuestas sin fecha van al final. Con fechas iguales se conserva el orden por prioridad. El número de posición (#1, #2…) sigue siendo el de prioridad en cualquier orden. La celda de la propuesta muestra «Fuente más reciente: {fecha}» si la hay. | Es la fecha que el SDL puede comprobar en el documento. Conservar el número de prioridad evita que el orden cambie lo que significa «#1». |
| D-V43 | **Evento `filter_changed`.** Se registra cuando cambia un filtro o el orden, con `tab`, `filter` y `value`. La búsqueda por nombre **nunca envía el texto**: solo registra `"text"` cuando el cuadro pasa de vacío a tener texto y `"empty"` cuando vuelve a quedar vacío. | Sirve para saber, en la semana de uso, si los SDL usan la barra. El texto podría traer nombres reales de clientes. |
| D-V44 | **Búsqueda sin distinguir mayúsculas ni acentos.** Se compara el nombre y el texto normalizados (NFD, sin marcas diacríticas, en minúsculas, sin espacios al inicio ni al final) con `includes`. Nunca se arma una expresión regular con lo que escribe la persona. El cuadro admite 60 caracteres como máximo. | «epsilon» encuentra «Cliente Épsilon». Sin expresiones regulares con texto del usuario no hay riesgo de ReDoS. |

### 13.2 Contratos

**Lista de países** (`helpers.js` en el portal y `radar-mp.validation.mjs` en la Lambda; si cambia una, cambia la otra):

| Código | Nombre en pantalla |
|---|---|
| `CR` | Costa Rica |
| `DO` | República Dominicana |
| `GT` | Guatemala |
| `HN` | Honduras |
| `NI` | Nicaragua |
| `PA` | Panamá |
| `SV` | El Salvador |

**Conjunto de datos** (cambia la sección 3.2 y V3.1):

| Campo | Regla |
|---|---|
| `clients[].country` | Código de la lista. `validateDataset(dataset, { requireCountry: true })` rechaza el conjunto si falta en algún cliente. Sin la opción, puede faltar, pero si viene tiene que estar en la lista. El modo `sdl` y `checkFictitiousDatasets` usan `requireCountry: true`. |

Valores ficticios:

| Conjunto | Clientes |
|---|---|
| `demo.json` | Cliente Alfa `PA`, Cliente Beta `CR`, Cliente Gamma `PA` |
| `T4K2Q8M1ZP.json` | Cliente Delta `PA`, Cliente Épsilon `CR`, Cliente Zeta `PA` |
| `T9Q7W3R5XN.json` | Cliente Eta `GT`, Cliente Theta `SV`, Cliente Iota `GT` |

Dos clientes del mismo país en cada conjunto permiten probar que el filtro deja más de uno.

**Service** (`radar-mp.service.js`):

| Función | Cambio |
|---|---|
| `getClients()` | Cada cliente agrega `country` (código o `null`). |
| `getRecommendations(clientId)` | Cada propuesta agrega `latestSourceDate` (`aaaa-mm-dd` o `null`, D-V42). El orden de la lista no cambia. |
| `trackEvent("filter_changed", { tab, filter, value })` | Tipo nuevo, con los valores de la tabla de eventos. |

**Funciones puras nuevas** (`helpers.js`):

| Función | Entrada | Salida |
|---|---|---|
| `normalizeSearchText(text)` | `"  Épsilon "` | `"epsilon"` |
| `filterClients(clients, { name, country })` | lista de `getClients`, `name` texto, `country` código o `"all"` | los clientes cuyo nombre normalizado incluye `name` normalizado y, si `country` no es `"all"`, con ese país. Con `name` vacío no filtra por nombre. |
| `filterAndSortRows(rows, { priority, sort })` | filas de la tabla, `priority` en `all`, `high`, `medium`, `low`; `sort` en `priority`, `newest`, `oldest` | las filas de esa prioridad, en el orden de D-V42. No cambia la lista de entrada. |

**Estado de los filtros** (`Index`): `{ name: "", country: "all", priority: "all", sort: "priority" }` por defecto. `ClientsTab` recibe `filters` y `onFiltersChange`; `ProposalsTab`, los mismos además de los que ya recibe.

**Evento nuevo** (se agrega a la tabla de V3.3; el portal y la Lambda validan igual):

| `type` | Campos | Valores | Dónde se registra |
|---|---|---|---|
| `filter_changed` | `tab`, `filter`, `value` | `tab: "clientes"` con `filter` en `name` (`value` `"text"` o `"empty"`) y `country` (`value` un código o `"all"`). `tab: "propuestas"` con `filter` en `priority` (`all`, `high`, `medium`, `low`) y `sort` (`priority`, `newest`, `oldest`). Otra combinación da 400. | `ClientsTab` y `ProposalsTab`, al cambiar el valor. Elegir el mismo valor otra vez no registra nada. |

La exportación no cambia: el evento sale como las demás filas `event`, con `tab`, `filter` y `value` en `detail`.

### 13.3 Interfaz y textos exactos

**«Mis clientes»**, barra (`radar-mp-filter-bar`), en este orden:
- `Input` con `allowClear`, `maxLength={60}`, etiqueta visible «Buscar cliente» y marcador «Nombre del cliente». Filtra mientras se escribe.
- `Select` con etiqueta visible «País». Primera opción «Todos los países»; después, solo los países que tienen los clientes del conjunto, por nombre. Si ningún cliente trae país, el `Select` no se muestra.
- Columna nueva «País», después de «Cliente», con el nombre del país o «—».
- Sin coincidencias: «Ningún cliente coincide con la búsqueda.» y un botón «Quitar filtros» que vuelve `name` y `country` a sus valores por defecto. Sin clientes en el conjunto sigue el texto vacío de hoy.

**«Propuestas y costo»**, la barra reemplaza a la fila de hoy (`radar-mp-toolbar`), en este orden:
- «Cliente»: el `Select` de hoy con `showSearch`; filtra las opciones con `normalizeSearchText`.
- «Prioridad»: `Radio.Group` de botones «Todas», «Alta», «Media», «Baja».
- «Orden»: `Select` con «Por prioridad», «Más recientes primero», «Menos recientes primero».
- «Ver el criterio de prioridad», sin cambios.
- Debajo de la barra, como hoy: «Buscar propuestas», el aviso de cifras de ejemplo y el costo por hora.
- Sin propuestas de la prioridad elegida: «Este cliente no tiene propuestas de prioridad {alta | media | baja}.» Reemplaza a `emptyHigh`.
- En la celda de la propuesta, después de «Fuentes: …», la línea «Fuente más reciente: {aaaa-mm-dd}» si `latestSourceDate` no es `null`. La fecha se muestra tal cual, porque es un día y no una hora.
- Se retira el texto `TEXTS.cost.highOnly` («Solo prioridad alta») de `helpers.js`. Es un texto de la calculadora: se avisa a esa sesión en el reporte.

**Accesibilidad:** cada control tiene etiqueta visible asociada (`label` con `htmlFor`, o `aria-label` igual a la etiqueta en el `Select`). El total de la tabla («Total: {n}») refleja lo filtrado.

### 13.4 Lo que cambia en la sesión de skills

La sesión que arma el `session.json` (skills `radar-mp-propuestas` y `radar-mp-sesion`, rama `feat/skills-conjuntos-sdl-v5`) tiene que:

1. Agregar `country` a cada cliente, con un código de la lista de la sección 13.2. Lo toma del país del sitio del cliente en los informes de MP. Si los documentos no lo dicen o hay más de uno, lo pregunta a la persona responsable en vez de suponerlo.
2. En los conjuntos por SDL, tratar `country` como obligatorio: `radar-mp-sesion` valida con `requireCountry: true` antes de copiar.
3. No cambiar nada más del contrato. `latestSourceDate` lo calcula el portal a partir de `sources[].date`, así que conviene que las fuentes traigan fecha siempre que el documento la tenga.

### 13.5 Criterios de aceptación

- **CA-V31** `validateDataset` con `requireCountry: true` rechaza un conjunto con un cliente sin `country` o con `"Panamá"`. Sin la opción, acepta uno sin `country` y rechaza uno con `"XX"`. Los tres conjuntos ficticios traen los países de la sección 13.2.
- **CA-V32** `getClients` trae `country` y `getRecommendations` trae `latestSourceDate` según D-V42.
- **CA-V33** `normalizeSearchText`, `filterClients` y `filterAndSortRows` dan las salidas de la sección 13.2, incluidas las propuestas sin fecha al final en los dos órdenes y el empate que conserva el orden por prioridad.
- **CA-V34** En «Mis clientes», escribir «epsilon» deja solo a Cliente Épsilon; elegir «Panamá» deja a Delta y Zeta; «Quitar filtros» vuelve a mostrar los tres. La columna «País» muestra el nombre.
- **CA-V35** En «Propuestas y costo» no existe «Solo prioridad alta». Con «Alta» solo se ven las altas, con «Baja» y sin bajas aparece el texto vacío de la sección 13.3, y «Más recientes primero» ordena por `latestSourceDate` sin cambiar el número de posición.
- **CA-V36** Los filtros elegidos siguen puestos al ir a otra pestaña y volver, y al cambiar de cliente. Al montar de nuevo `Index` vuelven a los valores por defecto. La URL no cambia al filtrar.
- **CA-V37** Cambiar un filtro registra `filter_changed` con los campos de la sección 13.2. Escribir varias letras en «Buscar cliente» registra un solo `"text"`, y ningún evento lleva lo escrito. La Lambda acepta las combinaciones válidas y responde 400 a una combinación cruzada (por ejemplo `tab: "clientes"` con `filter: "sort"`) o a un `value` fuera de la lista.
- **CA-V38** Las pruebas de la 5.3 y de la 5.4 siguen en verde, salvo las que usaban «Solo prioridad alta» (marcadas «(5.5)» en la matriz).

### 13.6 Puntos abiertos

| ID | Punto | Responde |
|---|---|---|
| PA-V03 | Confirmar la lista de países: ¿son los siete de la sección 13.2 o hay otros donde GBM tenga clientes de MP? | Iván Castillero |

## 14. Versión 6: mejoras del feedback del 4-dic

Encargo de la sesión gestora (2026-12-04), antes de liberar el enlace a los SDL. La hace la sesión de plataforma en la rama `feat/v6-feedback-sdl`, que parte de `main` (`01808e2`, con la 5.5). Prevalece sobre las secciones 1 a 13 donde las contradice. No cambia la calculadora (supuestos, cálculo ni columnas de costo) ni el CSV de exportación.

Prioridad: los puntos 1 a 3 (secciones 14.3 a 14.5) para el lunes 7-dic. El punto 4 (sección 14.6) puede salir en una segunda versión si no queda listo el lunes en la mañana.

### 14.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V45 | **Versión del esquema.** El conjunto agrega `schemaVersion`, un entero: si falta o es `5`, se valida como hasta la 5.5; si es `6`, se exigen `recommendations[].product` y `clients[].services`; otro valor se rechaza. `validateDataset(dataset, { requireSchemaVersion: 6 })` rechaza un conjunto que no sea de la versión 6. El modo `sdl` y `checkFictitiousDatasets` (build) usan esa opción; `demo` y `session` no, para no romper los `session.json` existentes. | Los campos nuevos son obligatorios solo en los conjuntos de la versión 6, como pide el encargo. Exigirla en `sdl` y en el build evita que un SDL vea la columna «Producto» vacía. |
| D-V46 | **Clic en la fila o en el nombre abre las propuestas.** En «Mis clientes», el nombre del cliente pasa a ser un enlace a sus propuestas (el mismo destino que «Ver propuestas», con el código del SDL) y un clic en cualquier otra parte de la fila hace lo mismo. Los clics en enlaces y botones de la fila («Ver propuestas», «Estado de los servicios») no disparan el clic de la fila. La fila muestra el cursor de mano. | Es el feedback: las personas hacen clic en la fila o en el nombre y no pasaba nada. El enlace en el nombre deja el camino también con teclado. |
| D-V47 | **Producto por propuesta.** Cada propuesta lleva `product`: el producto o servicio al que aplica, en texto (por ejemplo «IBM MQ» o «Servidores Power»). Conviene que se escriba igual que en `services[].product` del mismo cliente, pero el validador no lo exige. | La propuesta puede tratar de algo que no está en la lista de servicios contratados. |
| D-V48 | **Filtro por producto en «Propuestas y costo».** Un `Select` «Producto» en la barra, con «Todos los productos» y los productos de las propuestas del cliente elegido, por nombre. Vive en el estado de `Index` como los demás filtros (`product`, por defecto `"all"`). Si al cambiar de cliente el producto elegido no existe en el nuevo, el filtro vuelve a «Todos los productos» sin registrar evento. | El producto depende del cliente: dejarlo puesto daría una tabla vacía sin motivo. |
| D-V49 | **El evento del filtro por producto no lleva el nombre.** `filter_changed` con `tab: "propuestas"`, `filter: "product"` y `value` `"selected"` o `"all"`. | Sigue la regla de D-V43: la Lambda valida con lista blanca y no guarda texto libre. |
| D-V50 | **«Estado de los servicios» en un panel lateral.** El enlace va en la columna «Acción» de «Mis clientes», junto a «Ver propuestas». Abre un `Drawer` de antd con la lista de productos del cliente. No cambia la URL ni la pestaña. Solo lectura. | Es una consulta rápida que no saca al SDL de su lista. |
| D-V51 | **Qué fuente manda.** Cada servicio trae lo que dice el informe de MP (`mp`) y lo que dice la bitácora (`log`), y al menos uno de los dos. El portal muestra la lectura de `log` si su fecha es posterior a la de `mp`; si no, la de `mp`. Con fechas iguales manda el MP. No se calcula nada más. | Es la regla del encargo («si la bitácora es más reciente que el MP, manda la bitácora»). En el portal se puede probar; en los datos dependería de cada corrida del skill. |
| D-V52 | **Registro de tipo CR en la bitácora.** Las lecturas de la bitácora son de tipo `SR` (solicitud de servicio) o `CR` (solicitud de cambio). `sources[].type` de las propuestas no cambia (`MP`, `IN`, `SR`). | El encargo nombra SR y CR como origen de la versión. |
| D-V53 | **Evento `services_opened`.** Se registra al abrir «Estado de los servicios», con `clientId`. | Para saber en la semana de uso si los SDL usan la vista nueva. |

### 14.2 Contratos

**Conjunto de datos** (cambia las secciones 3.2, V3.1 y 13.2):

| Campo | Regla |
|---|---|
| `schemaVersion` | Opcional, entero `5` o `6`. Sin él, el conjunto es de la versión 5. |
| `recommendations[].product` | Versión 6: obligatorio, texto de 2 a 60 caracteres sin contar espacios al inicio ni al final. Versión 5: opcional; si viene, cumple la misma regla. |
| `clients[].services` | Versión 6: obligatorio, lista (puede estar vacía). Versión 5: opcional; si viene, cumple las reglas de abajo. |
| `services[].product` | Texto de 2 a 60 caracteres. No se repite dentro del mismo cliente (se compara con `normalizeSearchText`). |
| `services[].mp` | `null` u objeto `{ version, date, reference }`: lo que dice el informe de MP. |
| `services[].log` | `null` u objeto `{ type, version, date, reference }`, con `type` en `SR` o `CR`: lo que dice la bitácora. |
| `version` | Texto de 1 a 40 caracteres (por ejemplo «9.3.0.5» o «AIX 7.3 TL2»). |
| `date` | `aaaa-mm-dd`, una fecha válida. |
| `reference` | Texto no vacío, como `sources[].reference`. |
| — | Al menos uno de `mp` y `log` no es `null`. Otro campo dentro de un servicio se rechaza. |

Ejemplo:

```json
{
  "product": "IBM MQ",
  "mp": { "version": "9.2.0.4", "date": "2026-09-15", "reference": "MP-A-2026-09" },
  "log": { "type": "CR", "version": "9.3.0.5", "date": "2026-10-20", "reference": "CR-10482" }
}
```

Valores ficticios: `demo.json`, `T4K2Q8M1ZP.json` y `T9Q7W3R5XN.json` pasan a `schemaVersion: 6`, con `product` en cada propuesta y de 2 a 4 servicios por cliente. En cada conjunto hay al menos un servicio donde manda la bitácora, uno donde manda el MP, uno solo con `mp` y uno solo con `log`, y un cliente de `demo.json` con `services: []`. Los 5 conjuntos de los SDL los entrega la sesión de datos (sección 14.7).

**Service** (`radar-mp.service.js`):

| Función | Cambio |
|---|---|
| `getClients()` | Cada cliente agrega `hasServices`: `true` si el conjunto trae `services` para ese cliente (aunque esté vacía). |
| `getRecommendations(clientId)` | Cada propuesta agrega `product` (texto recortado o `null`). |
| `getServices(clientId)` | Nueva. Devuelve `{ clientName, services: [{ product, version, updatedAt, source: { kind, type, reference, date } }] }`, por producto en orden alfabético (`localeCompare` en español). `kind` es `"mp"` o `"log"` según D-V51; `version` y `updatedAt` son los de la lectura que manda. Rechaza con 404 «El cliente no existe.» si el cliente no existe. Si el cliente no trae `services`, devuelve la lista vacía. |
| `trackEvent` | Tipos nuevos de la tabla de eventos. |

**Funciones puras nuevas** (`helpers.js`):

| Función | Entrada | Salida |
|---|---|---|
| `pickServiceReading(service)` | un servicio del conjunto | `{ kind: "log", ...service.log }` si `log` no es `null` y su fecha es posterior a la de `mp` (o `mp` es `null`); si no, `{ kind: "mp", ...service.mp }`. |
| `formatServiceSource(source)` | `source` de `getServices` | MP: «MP de {mes} de {aaaa} ({reference})», por ejemplo «MP de septiembre de 2026 (MP-A-2026-09)». Bitácora: «{SR o CR} del {aaaa-mm-dd} en la bitácora ({reference})», por ejemplo «CR del 2026-10-20 en la bitácora (CR-10482)». El mes va en minúsculas y en español, sin depender de la zona horaria. |
| `filterAndSortRows(rows, { priority, sort, product })` | como en la 5.5, más `product` (nombre o `"all"`) | además, solo las filas con ese producto (comparación exacta del texto recortado). |

**Estado de los filtros** (`Index`): `{ name: "", country: "all", priority: "all", sort: "priority", product: "all" }`.

**Eventos** (se agregan a la tabla de V3.3; el portal y la Lambda validan igual):

| `type` | Campos | Valores | Dónde se registra |
|---|---|---|---|
| `filter_changed` | `tab`, `filter`, `value` | Lo de la 5.5, más `tab: "propuestas"` con `filter: "product"` y `value` en `selected` o `all`. | `ProposalsTab`, al cambiar el producto. Elegir otro producto estando ya uno elegido registra `"selected"` otra vez. |
| `services_opened` | `clientId` | `clientId` con la regla de V3.4 | `ClientsTab`, al abrir el panel |

La exportación no cambia: los eventos salen como filas `event`.

### 14.3 Punto 1: clic en la fila o en el nombre

- La celda «Cliente» es un `Link` con el mismo destino que «Ver propuestas» (`buildSearch(TAB_KEYS.PROPOSALS, client.id, undefined, sdl)`).
- `Table` con `onRow`: un clic en la fila hace `history.push` a ese destino, salvo que el clic venga de un `a` o un `button` dentro de la fila.
- Clase `radar-mp-clickable-row` con `cursor: pointer` y el fondo de hover de antd.
- **HTML de un solo archivo:** el HTML se construye en la rama `feat/html-compartible` (enrutador por hash, `build:html`), que no está en `main`. Para revisar el punto 1 en el HTML hay que integrar esa rama en `feat/v6-feedback-sdl` (con permiso de Iván Castillero) y generar el HTML con los conjuntos de la versión 6. La prueba manual TC-F1-193 se hace sobre ese HTML.

### 14.4 Punto 2: columna y filtro «Producto»

- Columna «Producto» en la tabla de «Propuestas y costo», después de «Propuesta» y antes de «Pérdida esperada si no se actúa (12 meses)». Muestra `product` o «—». No toca las columnas ni la lógica de costo; se deja una nota para la sesión de calculadora en `proto/encargos/2026-12-04-nota-calculadora-v6.md`.
- Barra, en este orden: «Cliente», «Producto», «Prioridad», «Orden», «Ver el criterio de prioridad».
- `Select` con etiqueta visible «Producto», `aria-label` igual, `showSearch` con `normalizeSearchText`. Primera opción «Todos los productos»; después, los productos de las propuestas del cliente, sin repetir y por nombre. Si ninguna propuesta del cliente trae `product`, el `Select` no se muestra.
- Sin propuestas con los filtros elegidos: si el producto es «Todos los productos», el texto de la 5.5; si no, «Este cliente no tiene propuestas con esos filtros.» y un botón «Quitar filtros» que vuelve `product` y `priority` a `"all"`.

### 14.5 Punto 3: filtro por país con 4 o más países

No cambia el comportamiento de la 5.5. Se agregan pruebas con un conjunto construido en la prueba de 6 clientes en 4 países (CR, GT, HN y PA, dos de ellos con dos clientes): el `Select` lista los 4 países por nombre después de «Todos los países»; cada país deja solo sus clientes; el país combinado con la búsqueda por nombre funciona; y con un país elegido, «Quitar filtros» vuelve a mostrar los 6. En el navegador se revisa que «República Dominicana», el nombre más largo, se lee completo en el `Select` y en la lista (ancho mínimo del `Select`: 200 px).

### 14.6 Punto 4: «Estado de los servicios»

- En la columna «Acción» de «Mis clientes», después de «Ver propuestas», un botón con estilo de enlace «Estado de los servicios». Solo aparece si `hasServices` es `true`.
- Abre `ServicesDrawer` (`components/radar-mp/ServicesDrawer.jsx`), un `Drawer` a la derecha, de 640 px de ancho (100 % por debajo de 768 px), que se cierra con su botón, con Esc o con un clic fuera. Al cerrar, el foco vuelve al botón que lo abrió.
- Título: «Estado de los servicios: {nombre del cliente}». Subtítulo: «Versión de cada producto contratado según el informe de MP o la bitácora. Si la bitácora es más reciente que el MP, se muestra la de la bitácora.»
- Tabla sin paginación con las columnas «Producto», «Versión actual», «Última actualización» (`aaaa-mm-dd`, tal cual) y «Fuente» (`formatServiceSource`).
- Carga con `getServices`: mientras carga, «Cargando…» (el `Spin` de hoy); si falla, `LoadError` con «Reintentar»; con la lista vacía, «No hay datos de los servicios de este cliente.».
- Registra `services_opened` al abrirse.

### 14.7 Lo que cambia en la sesión de datos

Resumen en `proto/encargos/2026-12-04-esquema-v6.md`, que se escribe después de la aprobación. En corto: los conjuntos por SDL pasan a `schemaVersion: 6`, con `product` en cada propuesta y `services` en cada cliente, tomando la versión del informe de MP y de las SR o CR de la bitácora; validan con `requireSchemaVersion: 6` antes de copiar. Si un documento no dice la versión de un producto, el servicio no se inventa: se omite o lleva solo la lectura que sí existe.

### 14.8 Criterios de aceptación

- **CA-V39** `validateDataset` acepta un conjunto sin `schemaVersion` y sin campos nuevos, y rechaza `schemaVersion: 7`. Con `schemaVersion: 6` rechaza una propuesta sin `product`, con `product` de 1 o de 61 caracteres y un cliente sin `services`. Con `requireSchemaVersion: 6` rechaza un conjunto de la versión 5. Los tres conjuntos ficticios son de la versión 6 y pasan.
- **CA-V40** El validador rechaza un servicio sin `mp` ni `log`, un producto repetido en el mismo cliente (también con otra capitalización o sin acentos), `log.type` `IN`, una fecha `2026-02-30`, una versión de 41 caracteres y un campo extra. El modo `sdl` da enlace no válido con un conjunto de la versión 5.
- **CA-V41** En «Mis clientes», un clic en el nombre o en otra celda de la fila abre «Propuestas y costo» con ese cliente y conserva el código del SDL; un clic en «Estado de los servicios» no cambia de pestaña.
- **CA-V42** Con 6 clientes en 4 países, el filtro por país lista los 4 por nombre, cada uno deja solo sus clientes, se combina con la búsqueda por nombre y «Quitar filtros» vuelve a los 6.
- **CA-V43** La columna «Producto» muestra el producto o «—». El filtro «Producto» lista los productos del cliente sin repetir y por nombre, deja solo sus propuestas, se combina con la prioridad, se conserva al ir a otra pestaña y vuelve a «Todos los productos» al elegir un cliente que no lo tiene. Las columnas y los valores de costo no cambian.
- **CA-V44** `filter_changed` con `product` registra `"selected"` o `"all"` y nunca el nombre del producto. La Lambda acepta `propuestas`/`product`/`selected` y `all`, y responde 400 a `propuestas`/`product`/`IBM MQ` y a `clientes`/`product`/`all`.
- **CA-V45** `pickServiceReading` elige la bitácora solo si su fecha es posterior a la del MP; con fechas iguales, el MP; con una sola lectura, esa. `formatServiceSource` da los textos de la sección 14.2. `getServices` ordena por producto y rechaza un cliente que no existe.
- **CA-V46** «Estado de los servicios» abre el panel con el título, las cuatro columnas, la fuente que manda y el texto vacío de la sección 14.6; registra `services_opened`; no aparece en un cliente sin `services`. La Lambda acepta `services_opened` con `clientId` y responde 400 con un campo extra.
- **CA-V47** Las pruebas de la 5.5 y anteriores siguen en verde, salvo las que cambian sus valores esperados por los campos nuevos (marcadas «(v6)» en la matriz).

### 14.9 Puntos abiertos

| ID | Punto | Responde |
|---|---|---|
| PA-V04 | Integrar `feat/html-compartible` en `feat/v6-feedback-sdl` para revisar el punto 1 en el HTML de un solo archivo. | Iván Castillero |
| PA-V05 | El build y el modo `sdl` exigen la versión 6 (D-V45): hasta que la sesión de datos entregue los 5 conjuntos con `product` y `services`, el sitio de los SDL no se puede construir con esta versión. | Sesión de datos |
| PA-V06 | ¿Hay otros orígenes de la versión además del MP y de las SR o CR de la bitácora (por ejemplo, el inventario del contrato)? | Iván Castillero |

## 15. Versión 6.1: Microsoft Clarity y respuestas en el navegador

Encargo de la sesión gestora (2026-12-06), aprobado por Iván Castillero. El sitio que el dev publica en S3 es el HTML estático de un solo archivo, sin backend: hoy no registra el uso y las respuestas se pierden al recargar. La 6.1 agrega Microsoft Clarity (grabación de sesiones y analítica de uso de Microsoft) y activa la parte de `localStorage` del plan B (V6). Los datos del sitio son ficticios y se quiere registrar todo lo posible. Decisiones de Iván del 2026-12-06: Clarity va en el HTML estático que se publica, y cada SDL se distingue con una etiqueta en su enlace, no con los 5 códigos.

### 15.1 Decisiones

| ID | Decisión | Por qué |
|---|---|---|
| D-V54 | **Clarity solo con `VITE_CLARITY_ID`.** Si el build trae `VITE_CLARITY_ID` con formato válido (`^[a-z0-9]{6,20}$`), el portal carga Clarity al abrir; si no existe o no es válido, no se carga nada: ni el script, ni `window.clarity`. El ID del proyecto es `zp3tpbep3l` y no es secreto, pero no se escribe en el código: va en la variable. | Encargo, punto 1. Desarrollo, pruebas y el HTML para abrir con doble clic quedan sin Clarity. |
| D-V55 | **Carga desde el código, sin script en línea.** `src/api/services/clarity.js` crea la cola estándar de Clarity (`window.clarity.q`) y agrega una sola vez `<script async src="https://www.clarity.ms/tag/<ID>">`. No se pega el fragmento en línea de Microsoft, para no exigir `'unsafe-inline'` en una CSP. | Una CSP (Content Security Policy, política de seguridad de contenido) con `script-src` sin `'unsafe-inline'` sigue funcionando. |
| D-V56 | **Dos HTML de un solo archivo.** `npm run build:html` queda igual: sin Clarity y sin `localStorage`, para abrir con doble clic (Clarity no está documentado para `file://`). `npm run build:s3` arma `dist-s3/index.html` con los mismos datos ficticios, Clarity (toma `VITE_CLARITY_ID` del entorno y falla si no está) y las respuestas en `localStorage`. Es el archivo que se sube al bucket. | Decisión de Iván: Clarity en el HTML publicado. |
| D-V57 | **Etiqueta del SDL en el enlace.** Sin backend, el enlace lleva `?sdl=<etiqueta>` antes del `#` (por ejemplo `/?sdl=sdl1#/main/radar-mp`). La etiqueta se lee de `window.location.search`, en minúsculas, con `^[a-z0-9-]{1,20}$`; si falta o no cumple, es `sin-etiqueta`. Solo etiqueta: no filtra datos ni pide nombre. En modo `sdl` (con backend) la etiqueta es el código del SDL. | Decisión de Iván: los 5 códigos quedan fuera del sitio estático. |
| D-V58 | **Sesión identificada.** Al cargar Clarity se llama `clarity("identify", <etiqueta>, undefined, undefined, <etiqueta>)` y `clarity("set", "sdl", <etiqueta>)`. | Encargo, punto 2. Clarity cifra el `custom-id` en el navegador; el nombre amigable deja ver la etiqueta en las grabaciones. |
| D-V59 | **Cada evento de `trackEvent` va a Clarity.** Además de lo que hace hoy (lista en memoria o backend), `trackEvent` llama `clarity("event", <tipo>)` con el mismo tipo de V3.3 y agrega una etiqueta según la tabla de 15.2. Si Clarity no está cargado, no hace nada. Una falla de Clarity nunca rompe la pantalla. | Encargo, punto 3. Los eventos de Clarity solo llevan nombre; los datos van en etiquetas. |
| D-V60 | **Respuestas como etiquetas, con el motivo.** Al guardar una clasificación de «¿Qué harías?» o una calificación de «¿El costo es creíble?», se agrega una etiqueta con el id de la propuesta, el nombre del cliente, el valor y el motivo, recortada a 255 caracteres (límite de Clarity para clave y valor). Se aparta de D-V07 (sin textos libres en los eventos): solo para Clarity, porque los datos son ficticios. | Encargo, punto 3. En el modo Relaxed, Clarity igual enmascara los campos de texto, así que el motivo no se ve en la grabación. |
| D-V61 | **Plan B: respuestas en `localStorage`.** Solo si el build trae `VITE_RADAR_LOCAL_ANSWERS=true` y no hay backend (`isBackendEnabled()` es falso). Clave `radar-mp:<etiqueta>`. Se guarda el mismo objeto que devuelve el backend (`classifications`, `costRatings`, `costAdjustments`, `searches`) después de cada escritura que sale bien. Al abrir se lee y se aplica con la misma validación que lo que llega del backend (D-V24): lo dañado o de otro conjunto se descarta. Las búsquedas guardadas también vuelven a mostrar las propuestas pendientes de ese cliente. Si `localStorage` falla (lleno, bloqueado o JSON dañado), se sigue solo en memoria, sin aviso. Con backend, todo sigue igual que hoy. | Encargo, punto 4; V6. Se aparta de D-06 y D-C08 (nada en el almacenamiento del navegador); es aceptable porque los datos son ficticios. |
| D-V62 | **CSP de la plantilla.** `template.yaml` agrega a la cabecera de CloudFront los dominios que documenta Clarity: `https://www.clarity.ms` y `https://*.clarity.ms` en `script-src`, y `https://*.clarity.ms` y `https://c.bing.com` en `connect-src` e `img-src`. El plugin `connect-src-csp` también los agrega a la etiqueta `<meta>` cuando el build trae `VITE_CLARITY_ID`. El sitio estático en S3 no tiene CSP, así que no cambia nada ahí. | Encargo, punto 5; documentación de Clarity (CSP). |

### 15.2 Contratos

**`src/api/services/clarity.js`** (nuevo):

| Función | Contrato |
|---|---|
| `getClarityId()` | `VITE_CLARITY_ID` si cumple el formato de D-V54; si no, `null`. |
| `getVisitorTag()` | La etiqueta de D-V57. |
| `initClarity()` | Si hay ID y aún no se cargó: crea la cola, agrega el script y llama `identify` y `set("sdl", …)` (D-V58). Devuelve `true` si cargó y `false` si no. Llamarla dos veces no agrega otro script. |
| `sendClarityEvent(type, tag)` | Si Clarity se cargó: `clarity("event", type)` y, si hay `tag = { key, value }`, `clarity("set", key, value)` con el valor recortado a 255 caracteres. Nunca lanza. |

`Index.jsx` llama `initClarity()` una vez al montar, antes de `site_opened`.

**Etiquetas por evento** (D-V59). El tipo del evento es el de V3.3; la etiqueta se arma con los campos que ya lleva el evento:

| Evento | Clave de la etiqueta | Valor |
|---|---|---|
| `site_opened` | — | — |
| `tab_changed` | `tab` | `<tab>` |
| `client_opened` | `client` | `<clientId>` |
| `search_clicked` | `search` | `<clientId>` |
| `services_opened` | `services` | `<clientId>` |
| `filter_changed` | `filter` | `<tab>/<filter>/<value>` |
| `classification_saved` | `classification` | `<recommendationId> · <nombre del cliente> · <valor> · <motivo>` (D-V60) |
| `cost_rated` | `cost_rating` | `<recommendationId> · <nombre del cliente> · <valor> · <motivo>` (D-V60) |
| `assumptions_adjusted` | `assumptions` | `<recommendationId> · <claves ajustadas separadas por coma>` |

Sin motivo, el valor termina en el valor elegido. Las etiquetas de respuesta las agregan `saveClassification` y `saveCostRating`, que son las que conocen el motivo y el cliente; `trackEvent` sigue sin recibir textos libres (D-V07), así que la lista en memoria y la Lambda no cambian.

**Límite de Clarity:** una página admite hasta 128 etiquetas y el portal es una sola página. Una sesión muy larga puede pasar ese límite y Clarity ignora las que siguen; las grabaciones y los eventos se siguen registrando. Se acepta para la semana de uso.

**Plan B en el service** (D-V61): `radar-mp.service.js` agrega `loadLocalAnswers()` (al cargar el conjunto, antes de la primera lectura) y `saveLocalAnswers()` (después de cada escritura que sale bien: clasificación, calificación, ajuste, búsqueda). `isLocalAnswersEnabled()` es `true` solo con `VITE_RADAR_LOCAL_ANSWERS === "true"` y sin backend.

**Build:** `package.json` agrega `build:s3` (`VITE_RADAR_DATASET=compartible`, `VITE_RADAR_ROUTER=hash`, `VITE_RADAR_SINGLE_FILE=true`, `VITE_RADAR_LOCAL_ANSWERS=true`, salida `dist-s3/index.html`). `vite.config.js` hace fallar `build:s3` si `VITE_CLARITY_ID` no existe o no es válido. `dist-s3/` va a `.gitignore`.

### 15.3 Seguridad y desviaciones

- **Desviación declarada:** los datos de uso salen a un tercero, Microsoft Clarity: grabaciones de la pantalla (con los textos ficticios del sitio), clics, la etiqueta del SDL y, en etiquetas, las respuestas con sus motivos. Se aparta de la corrección H-02 (sin fuente externa), de D-V07 (sin textos libres) y de D-06 y D-C08 (nada en el navegador). Es aceptable porque todos los datos del sitio son ficticios; el motivo es texto libre que escribe una persona real y la ayuda ya pide no poner nombres.
- **Sin datos personales en la etiqueta:** la etiqueta del enlace es un alias corto (`sdl1`), nunca el nombre ni el correo del SDL. La relación alias-persona queda fuera del repositorio y de Clarity.
- **Retención (documentación de Clarity, 2026-12-06):** Clarity guarda las grabaciones 30 días; las marcadas como favoritas, hasta 9 meses. Los mapas de calor, hasta 9 meses.
- **Enmascaramiento:** el proyecto se configura en Relaxed (Settings → Masking): no enmascara el texto de la página; los campos de entrada y las listas desplegables se enmascaran siempre.
- **Clasificación:** la propuesta sigue siendo GBM Sensitivo (D-V21). Enviar datos de uso a un servicio de Microsoft lo confirma Seguridad (PA-V07).

### 15.4 README de despliegue

`prototipo/deploy/README.md` agrega una sección «Sitio estático con Clarity» con: cómo armar `index.html` con `VITE_CLARITY_ID=<ID> npm run build:s3` (o con la variable en `prototipo/web/.env.local`, fuera de git) y cómo subirlo; los enlaces por SDL con `?sdl=<etiqueta>` antes del `#`; el enmascaramiento en Relaxed (Settings → Masking); y que las grabaciones importantes se marquen como favoritas antes de los 30 días. La sección de la plantilla menciona los dominios de Clarity en la CSP.

### 15.5 Criterios de aceptación

- **CA-V48** Sin `VITE_CLARITY_ID`, o con un ID que no cumple el formato, el portal no agrega ningún script de Clarity ni define `window.clarity`, y `trackEvent`, `saveClassification` y `saveCostRating` funcionan igual que en la 6.
- **CA-V49** Con `VITE_CLARITY_ID=zp3tpbep3l`, al abrir se agrega una sola vez `<script async src="https://www.clarity.ms/tag/zp3tpbep3l">`, se llama `identify` y `set("sdl", …)` con la etiqueta, y la etiqueta sale de `?sdl=` (`sdl1`, `SDL1` da `sdl1`, `<b>` da `sin-etiqueta`, sin parámetro `sin-etiqueta`); en modo `sdl` es el código.
- **CA-V50** Cada tipo de V3.3 registrado con `trackEvent` produce `clarity("event", <tipo>)` y la etiqueta de 15.2. Una clasificación y una calificación guardadas producen su etiqueta con el id, el cliente, el valor y el motivo, recortada a 255 caracteres. Un guardado que falla no envía etiqueta. Si `window.clarity` lanza un error, la pantalla y el guardado siguen.
- **CA-V51** Con `VITE_RADAR_LOCAL_ANSWERS=true` y sin backend, cada clasificación, calificación, ajuste y búsqueda que sale bien queda en `localStorage` con la clave `radar-mp:<etiqueta>`; al recargar vuelven a verse. Un JSON dañado, ids que no son del conjunto o un `localStorage` que lanza error no rompen nada. Sin la variable, o con backend, no se escribe nada en `localStorage`.
- **CA-V52** La CSP de la plantilla y la etiqueta `<meta>` con `VITE_CLARITY_ID` permiten los dominios de D-V62 y nada más cambia; sin `VITE_CLARITY_ID`, la etiqueta `<meta>` queda igual que en la 6. `build:s3` falla sin `VITE_CLARITY_ID`.
- **CA-V53** Las pruebas de la versión 6 y anteriores siguen en verde.

### 15.6 Puntos abiertos

| ID | Punto | Responde |
|---|---|---|
| PA-V07 | Confirmar con Seguridad que se pueden enviar datos de uso (grabaciones y motivos escritos por los SDL) a Microsoft Clarity. | Iván Castillero |
| PA-V08 | Lista de alias por SDL (`sdl1` a `sdl5`) y a quién corresponde cada uno, fuera del repositorio. | Iván Castillero |
