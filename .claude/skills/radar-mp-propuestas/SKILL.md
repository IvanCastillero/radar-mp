---
name: radar-mp-propuestas
description: Analiza en conjunto los informes de mantenimiento preventivo (MP) y las bitácoras de incidentes (IN), solicitudes de servicio (SR) y solicitudes de cambio (CR) de cada cliente y deja, por cliente, un archivo de análisis con propuestas priorizadas y el inventario de servicios (versión de cada producto) para el portal Radar MP. Úsalo cuando la persona responsable quiera generar o actualizar las propuestas de uno o más clientes a partir de documentos. Después se usa radar-mp-sesion para armar y validar el session.json.
---

# Radar MP: generar propuestas por cliente

Este skill produce un archivo de análisis por cliente (`trabajo/analisis/<clientId>.json`). No escribe el `session.json`: eso lo hace el skill `radar-mp-sesion`.

Contrato de salida final: `proto/03-spec.md`, sección 3.2. Criterio de prioridad: [references/criterio.md](references/criterio.md). Redacción y datos personales: [references/redaccion.md](references/redaccion.md). Leer los dos antes de redactar propuestas.

## 0. Antes de empezar

1. **Datos reales.** Si los documentos no son los ficticios de `generacion/ejemplo/`, preguntar a la persona responsable si Seguridad ya confirmó que se pueden procesar en la cuenta corporativa de Claude (PA-08). Sin un «sí» explícito, no leer los documentos. Leer también `~/.claude/guias/gbm-digital-desarrollo.txt`, secciones 0, 9.8 y 9.11.
2. **Clasificación.** Todo lo que hay en la corrida es GBM Confidencial. No copiar documentos ni resultados fuera de la carpeta de la corrida. No subirlos a otro servicio.
3. **Carpeta de la corrida.** Una carpeta por corrida, fuera de git, por ejemplo `generacion/sesion-2026-11-20/`:

```text
generacion/<corrida>/
  entrada/
    clientes.json            # [{ "id": "c1", "name": "Cliente Alfa", "segment": "Value", "country": "PA" }]
    c1/                      # una carpeta por cliente, con el id de clientes.json
      MP_<referencia>.<ext>  # un informe de preventivo por archivo (pdf, docx, md, txt)
      IN_<nombre>.<ext>      # bitácora de incidentes: uno o varios tickets (csv, xlsx, txt, pdf)
      SR_<nombre>.<ext>      # bitácora de solicitudes de servicio
      CR_<nombre>.<ext>      # bitácora de solicitudes de cambio (por ejemplo, una actualización de versión)
  trabajo/
    inventario.json          # paso 1
    hallazgos/c1.md          # paso 2, notas internas
    analisis/c1.json         # paso 3, lo que lee radar-mp-sesion
  salida/session.json        # lo escribe radar-mp-sesion
```

La referencia de un informe sigue el patrón `MP-<código del cliente>-<aaaa-mm>`, por ejemplo `MP-ALFA-2026-09`. Si el cliente tiene un informe por producto en el mismo mes, se agrega el producto: `MP-ALFA-DB2-2026-09`. En las bitácoras, la referencia de cada fuente es el número del ticket (`IN-000412`, `SR-000877`, `CR-010482`).

En `clientes.json`, cada cliente lleva `country`: el país del sitio del cliente, como código ISO 3166-1 alfa-2 de esta lista (versión 5.5 del portal, `proto/03-spec.md`, sección 13.2):

| Código | País |
|---|---|
| `CR` | Costa Rica |
| `DO` | República Dominicana |
| `GT` | Guatemala |
| `HN` | Honduras |
| `NI` | Nicaragua |
| `PA` | Panamá |
| `SV` | El Salvador |

Va el código, no el nombre: `"PA"`, no `"Panamá"`. Se llena en el paso 2, con lo que dicen los informes; no se supone.

También puede llevar `hourlyCost`: el costo por hora de servicio detenido como par `[mínimo, máximo]` en USD, o `null` si no se conoce. Lo usa la calculadora del costo de no actuar del portal.

## 1. Inventario

```bash
node .claude/skills/radar-mp-propuestas/scripts/inventariar.mjs generacion/<corrida>/entrada > generacion/<corrida>/trabajo/inventario.json
```

El script revisa `clientes.json`, lista los archivos de cada cliente con su tipo según el prefijo y avisa de archivos sin prefijo, carpetas sin cliente y clientes sin carpeta. Resolver los avisos con la persona responsable antes de seguir; los archivos sin prefijo válido no se analizan.

## 2. Lectura por documento (notas de hallazgos)

Por cada cliente, leer todos sus archivos y anotar en `trabajo/hallazgos/<clientId>.md` una línea por hallazgo, con su fuente:

```text
- [MP-ALFA-2026-09 | 2026-09-15] Sistema operativo de los servidores de base de datos fuera de soporte desde 2026-06. Recomendado actualizar.
- [IN-000412 | 2026-10-03] Servicio detenido: volumen de registros del servidor de aplicaciones lleno. Se liberó espacio a mano.
```

- PDF: leer con la herramienta Read (parámetro `pages` en informes largos). DOCX, XLSX o CSV grandes: usar los skills de documentos disponibles para extraer el texto. No instalar dependencias sin permiso.
- En los informes, buscar recomendaciones, hallazgos, observaciones, alertas, versiones, fechas de fin de soporte, capacidad, respaldos, firmware y certificados. En las bitácoras, causa, servicio afectado, fecha de apertura, estado y si se repite.
- Anotar también lo que **ya se resolvió** (un SR cerrado que ejecutó la recomendación, un informe posterior que ya no la menciona). Sirve para no proponer lo que ya se hizo.
- Las notas no llevan nombres, correos, teléfonos ni usuarios de personas (ver `references/redaccion.md`). Si hace falta distinguir a alguien, usar el rol («el ingeniero de campo», «el contacto del cliente»).
- Si un documento no se puede leer, anotarlo y avisar al final; no inventar su contenido.
- **País del cliente.** En cada informe de MP, anotar el país del sitio (campo «País» de la información general). Al terminar de leer al cliente:
  - si todos los informes dicen el mismo país y está en la lista, poner su código en `country` de `clientes.json`;
  - si ningún informe lo dice, o hay más de un país, **preguntarlo a la persona responsable**; no suponerlo;
  - si el país no está en la lista (punto abierto PA-V03), no cambiarlo por otro: dejar el cliente sin `country`, avisar a la persona responsable y detenerse antes de armar el conjunto. La lista la amplía la sesión de plataforma.

- **Versiones de los productos** (para el inventario de servicios del paso 3). Anotar cada versión que diga un documento, con su origen:
  - en los informes de MP: producto, versión instalada (la de la tabla de versión del producto o la que el texto diga de forma explícita), fecha y referencia del informe;
  - en las SR y CR: producto, versión que dejó o confirmó el ticket, fecha y número. Una SR o CR que cambia la versión después del último MP es un dato clave: puede resolver hallazgos anteriores.

```text
- [VERSIÓN | MP-ALFA-DB2-2026-07 | 2026-07-23] IBM Db2: 11.5.8.0
- [VERSIÓN | SR-461700 | 2026-10-14] IBM Db2: se aplicó el fix pack 11.5.9.0 (cerrada)
```

## 3. Análisis conjunto y propuestas

Con las notas de **todas** las fuentes del cliente a la vista:

1. Agrupar los hallazgos que hablan del mismo problema o de la misma acción, aunque vengan de documentos distintos. Una propuesta puede apoyarse en varios informes y tickets; cada propuesta es una acción, no un documento.
2. Descartar lo que ya se resolvió y lo que no lleva a una acción concreta (por ejemplo «los equipos se encuentran en buen estado»). Esto incluye lo que resolvió una SR o CR posterior al último informe: si una CR de octubre actualizó el producto, no se propone actualizarlo.
3. Cruzar fuentes: un hallazgo del preventivo que coincide con incidentes es más urgente; un incidente repetido sin recomendación en los informes es una propuesta nueva; una recomendación que se repite mes a mes sin atenderse sube de prioridad.
4. Asignar `priority`, `priorityReason` y `riskCategory` con [references/criterio.md](references/criterio.md).
5. Redactar `text` y `risk` con [references/redaccion.md](references/redaccion.md).
6. Poner en `product` el producto o servicio al que aplica la propuesta (de 2 a 60 caracteres), escrito **igual** que en el inventario de servicios del cliente, por ejemplo «IBM MQ». Si la propuesta trata de algo que no está en el inventario (por ejemplo, el sistema operativo de un servidor), usar el nombre del producto tal como lo dice el documento.
7. Armar el inventario de servicios del cliente (`services`), con las reglas de abajo. Las propuestas tienen que ser coherentes con la versión vigente de cada producto: la de la bitácora si es posterior a la del MP; si no, la del MP.
8. Si la persona responsable pasó un `session.json` anterior, comparar cada propuesta con las de ese cliente en el anterior. Si es la misma acción (aunque cambie la redacción o se sumen fuentes), poner en `previousId` el `id` anterior; si no, `null`. Así `radar-mp-sesion` marca `isNew`.

No hay tope de propuestas, pero sí de calidad: cada una debe tener sustento en al menos una fuente leída.

Escribir `trabajo/analisis/<clientId>.json`:

```json
{
  "clientId": "c1",
  "analyzedAt": "2026-11-12T15:00:00.000Z",
  "sourcesRead": [
    { "type": "MP", "reference": "MP-ALFA-2026-09", "date": "2026-09-15", "file": "MP_MP-ALFA-2026-09.md" }
  ],
  "unreadable": [],
  "services": [
    {
      "product": "IBM Db2",
      "mp": { "version": "11.5.8.0", "date": "2026-07-23", "reference": "MP-ALFA-DB2-2026-07" },
      "log": { "type": "SR", "version": "11.5.9.0", "date": "2026-10-14", "reference": "SR-461700" }
    },
    {
      "product": "IBM MQ",
      "mp": { "version": "9.2.0.20", "date": "2026-07-28", "reference": "MP-ALFA-MQ-2026-07" },
      "log": null
    }
  ],
  "proposals": [
    {
      "key": "so-bd-fuera-de-soporte",
      "priority": "high",
      "priorityReason": "Producto fuera de soporte",
      "riskCategory": "unsupported_product",
      "product": "IBM MQ",
      "text": "Actualizar el sistema operativo de los servidores de base de datos a una versión con soporte vigente.",
      "risk": "Si no se actúa, una falla no tendrá parche del fabricante y la recuperación dependerá de soluciones temporales.",
      "sources": [
        { "type": "MP", "reference": "MP-ALFA-2026-09", "date": "2026-09-15" },
        { "type": "MP", "reference": "MP-ALFA-2026-06", "date": "2026-06-16" }
      ],
      "previousId": null
    }
  ]
}
```

- `riskCategory`: la clave de la fila de `criterio.md` que dio la prioridad.
- `product`: obligatorio (esquema 6 del portal, `proto/03-spec.md`, sección 14).
- `services`: obligatorio; puede ser una lista vacía si ningún documento dice versiones. Reglas:
  - Qué entra: los productos que el cliente tiene contratados (los que revisa el MP) y los que aparecen en una SR o CR con su versión. El sistema operativo de los servidores no entra, salvo que sea un producto contratado. Un año («motor de integración de 2016») no es una versión.
  - Un servicio por producto, sin repetirlo (tampoco con otras mayúsculas o acentos). `product` de 2 a 60 caracteres, sin la versión en el nombre: «Windows Server», no «Windows Server 2012 R2».
  - `mp`: la versión del **informe de MP más reciente** que la diga, con la fecha (`aaaa-mm-dd`) y la referencia de ese informe; `null` si ningún informe la dice.
  - `log`: la **SR o CR más reciente** que cambia o confirma la versión, con `type` (`SR` o `CR`), versión, fecha y número; `null` si ninguna la dice. La fecha es la de **cierre** del ticket, cuando quedó la versión. Un ticket abierto no cambia la versión. Una IN no cuenta.
  - Al menos una de las dos lecturas. **Si ningún documento dice la versión, el producto no va en la lista: no se inventa.** `version` de 1 a 40 caracteres, tal como la escribe el documento.
  - Se entregan las dos lecturas tal como salen de los documentos: el portal decide cuál muestra.
  - Una CR no puede ir en `sources` de una propuesta (el portal acepta `MP`, `IN` y `SR`). Si una CR sustenta una propuesta, citar el informe o la SR relacionada y mencionar el cambio en las notas de hallazgos.
- `key`: identificador corto en kebab-case, único dentro del cliente. Solo sirve en el trabajo; el `id` final lo asigna `radar-mp-sesion`.
- `sources`: sin repetir; `date` en `aaaa-mm-dd` (fecha del informe o de apertura del ticket) o `null` si no se conoce. Ordenar de la más reciente a la más antigua.
- `sourcesRead` y `unreadable` son para el control de cobertura; no llegan al portal.

## 4. Cierre

1. Repasar cada propuesta contra la lista de verificación de `references/redaccion.md`.
2. Informar a la persona responsable, por cliente: país, servicios del inventario (y en cuáles manda la bitácora), documentos leídos, documentos que no se pudieron leer, número de propuestas por prioridad y cuántas son nuevas.
3. Seguir con el skill `radar-mp-sesion`.

## Varios clientes

Los clientes se analizan por separado: las propuestas de un cliente nunca se apoyan en fuentes de otro. Con muchos documentos, se puede encargar cada cliente a un subagente con este mismo skill, siempre dentro de la misma carpeta de la corrida.
