---
name: radar-mp-sesion
description: Arma el session.json del portal Radar MP a partir de los análisis por cliente que deja radar-mp-propuestas, marca las propuestas nuevas y la última búsqueda, revisa que no haya datos personales, lo valida con el validador del portal y, con permiso, lo copia al portal. Úsalo después de radar-mp-propuestas, o para revisar un session.json existente.
---

# Radar MP: armar y validar session.json

Entrada: la carpeta de la corrida que preparó `radar-mp-propuestas` (`entrada/clientes.json` y `trabajo/analisis/<clientId>.json`). Salida: `salida/session.json` con la forma de `proto/03-spec.md`, sección 3.2.

Los comandos se corren desde la raíz de «Radar MP». Solo usan Node (18 o superior), sin dependencias.

## 1. Datos que hay que pedir

Preguntar a la persona responsable, si no lo dijo:

- **Sesión anterior.** Ruta del `session.json` de la corrida previa, si hubo. Sin ella, todas las propuestas salen como nuevas.
- **Nombre del SDL** que verá en el correo de aviso (PA-11). Por defecto, «SDL de prueba».
- **Lista de nombres** (opcional): un archivo de texto, fuera de git y dentro de `trabajo/`, con un nombre de persona por línea, tomado de las fuentes (contactos, ingenieros). Sirve para comprobar que ninguno quedó en las propuestas. Se borra con el resto de la corrida.

## 2. Armar

```bash
node .claude/skills/radar-mp-sesion/scripts/armar-sesion.mjs --corrida generacion/<corrida> --anterior <session.json anterior> --sdl "<nombre>" --nombres generacion/<corrida>/trabajo/nombres.txt
```

`--anterior`, `--sdl` y `--nombres` son opcionales. `--fecha <ISO 8601>` fija `generatedAt` (útil para repetir el ejemplo). `--salida <archivo>` cambia la ruta del resultado.

**Conjuntos ficticios por SDL (versión 5.2 del portal).** Agregar `--ficticio`, que marca el conjunto con `"fictitious": true` y exige esa marca al validar, y `--supuestos <archivo>`, que copia la tabla `costAssumptions` de la calculadora. Si el validador de esta carpeta no es el de la 5.2, pasar el de la rama con `--validador <ruta>`. Los conjuntos se nombran `<CÓDIGO>.json`, con el código seudónimo del SDL (10 a 12 caracteres A-Z y 0-9), y van en `prototipo/web/datasets/sdl/` de esa rama. Nunca llevan datos reales.

Qué hace el script:

| Campo | Regla |
|---|---|
| `schemaVersion` | Siempre `6` (esquema de la versión 6 del portal, `proto/03-spec.md`, sección 14). |
| `generatedAt` | Fecha y hora de la corrida. |
| `criterion` | El texto de `radar-mp-propuestas/references/criterio.md`, tal cual. |
| `clients[].lastSearchAt` | `generatedAt` en los clientes analizados en esta corrida. Un cliente sin análisis conserva lo que tenía en la sesión anterior (o `null`) y sus propuestas anteriores, y se avisa. |
| `recommendations[].id` | `previousId` si la propuesta ya existía; si no, el siguiente `<clientId>-rNN` libre. Nunca se reutiliza un id de la sesión anterior para otra propuesta. |
| `recommendations[].isNew` | `true` si el cliente no tenía búsqueda anterior o si la propuesta no tiene `previousId`; `false` si ya existía. |
| `clients[].country` | Se copia de `clientes.json`. Obligatorio (versión 5.5). |
| `clients[].services` | Se copia del análisis (`services`), solo con `product`, `mp` y `log`. Obligatorio; puede ser una lista vacía. Un cliente sin análisis conserva los de la sesión anterior. |
| `recommendations[].product` | Se copia del análisis. Obligatorio. |
| `clients[].hourlyCost` | Se copia de `clientes.json` si viene. |
| `recommendations[].riskCategory` | Se copia del análisis si viene. |
| Otros campos | Se copian del análisis. Las notas internas (`key`, `sourcesRead`, `unreadable`) no pasan al portal. |

Antes de escribir, el script revisa:

1. **Datos personales y estilo** en `text`, `risk`, `priorityReason` y referencias de fuentes:
   - bloquean: correos, IP, teléfonos, tratamiento seguido de nombre («Ing. Pérez»), usuarios de dominio, emojis y los nombres de la lista;
   - avisan: posibles nombres de equipo, números de ticket en el texto y palabras terminadas en «cion» sin tilde.
   El mensaje dice el campo y la regla, nunca el valor encontrado.
2. **País** de cada cliente: tiene que venir y ser un código de la lista de la versión 5.5 (`CR`, `DO`, `GT`, `HN`, `NI`, `PA`, `SV`). Si falta, volver a `radar-mp-propuestas`, paso 2: el país sale de los informes o se pregunta, nunca se supone. Si el país del cliente no está en la lista, no se cambia por otro: se avisa a la persona responsable (PA-V03).
3. **Esquema 6**: `product` de 2 a 60 caracteres en cada propuesta; en cada servicio, `product` sin repetir en el cliente, al menos una lectura (`mp` o `log`), `log.type` en `SR` o `CR`, fechas válidas y ningún campo de más. Si falla, se corrige el análisis del cliente en `radar-mp-propuestas`.
4. **Formato** con `prototipo/web/src/api/mocks/radar-mp/validate-dataset.js`, el mismo validador que usa el portal al cargar, con `requireCountry: true` y `requireSchemaVersion: 6`. Con `--ficticio`, también `requireFictitious: true`. El validador de la carpeta principal puede ser anterior: pasar el de la rama vigente con `--validador`.

Si algo bloquea, no escribe `salida/session.json`. Corregir el análisis del cliente (no el JSON final) y volver a armar. Los avisos se revisan a mano y se resuelven o se explican a la persona responsable.

La revisión automática no encuentra todos los nombres de personas. Antes de entregar, leer las propuestas una vez más con ese fin.

## 3. Revisar un session.json existente

```bash
node .claude/skills/radar-mp-sesion/scripts/validar-sesion.mjs generacion/<corrida>/salida/session.json
```

## 4. Copiar al portal

Solo con un «sí» explícito de la persona responsable, porque escribe dentro de `prototipo/web`:

```bash
node .claude/skills/radar-mp-sesion/scripts/validar-sesion.mjs generacion/<corrida>/salida/session.json --copiar-al-portal
```

Vuelve a revisar y copia a `prototipo/web/src/api/mocks/radar-mp/fixtures/session.json`, que está fuera de git y fuera del build. Si ya existe, se niega a menos que se agregue `--reemplazar` (pedir permiso aparte para sobrescribir). No escribir nada más en `prototipo/web`.

Para ver el resultado en el portal:

```bash
cd "prototipo/web" && VITE_RADAR_DATASET=session npm run dev
```

## 5. Cierre

Informar a la persona responsable:

- el resumen por cliente que imprime el script (propuestas, alta, media, baja, nuevas y última búsqueda);
- los avisos que quedaron y por qué;
- los documentos que no se pudieron leer, según los análisis;
- que la corrida (`entrada/`, `trabajo/`, `salida/` y la copia en el portal) es GBM Confidencial y se borra al terminar las sesiones (Q-02 de la especificación).
