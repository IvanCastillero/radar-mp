# Despliegue del prototipo Radar MP versión 5.2

Guía para el dev del equipo que publica el prototipo en el sandbox de AWS. Los datos son ficticios y el sitio vive una semana (proto/03-spec.md, sección 10: V9 y V10). Los valores entre `<...>` son datos que usted pone; en este documento no hay cuentas, ids ni nombres reales.

## Requisitos

- AWS CLI v2 y AWS SAM CLI (Serverless Application Model), con credenciales del sandbox ya configuradas (`aws sts get-caller-identity` responde).
- Permiso en el sandbox para crear CloudFront, S3, API Gateway, Lambda, DynamoDB, CloudWatch Logs, AWS Budgets e IAM (roles de las funciones).
- Node 22 o superior y npm, para construir el sitio y generar la lista de ids.
- Permiso para que API Gateway escriba logs de acceso en CloudWatch Logs (`logs:CreateLogDelivery`, `logs:PutResourcePolicy` y afines) en la cuenta del sandbox.
- Runtime de las funciones: la plantilla usa `nodejs22.x`. Antes de desplegar, confirme en la página de runtimes de AWS (https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html) que sigue con soporte ese día; AWS no permite crear ni actualizar funciones con un runtime retirado (Node 20 llegó a su fin de vida el 30 de abril de 2026).
- Los 5 conjuntos de datos ficticios, uno por SDL. Los códigos los genera usted (apartado 1); la relación código-persona la guarda Iván Castillero fuera del repositorio.

## Qué crea la plantilla

`template.yaml` es una sola pila de CloudFormation (con la transformación SAM):

| Recurso | Detalle |
|---|---|
| Bucket S3 del sitio | Privado, con todo el acceso público bloqueado y cifrado SSE-S3. Solo CloudFront lo lee (Origin Access Control, OAC). |
| CloudFront | HTTPS obligatorio (`redirect-to-https`), política de caché optimizada, política propia de cabeceras (HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` y `Content-Security-Policy` con `frame-ancestors 'none'` y `form-action 'none'`) y una CloudFront Function que reescribe `/main/*` a `/index.html`. Sin páginas de error personalizadas: un archivo inexistente da 403. |
| API HTTP | CORS solo para el origen del sitio, métodos `GET, PUT, POST, OPTIONS`; 10 solicitudes por segundo (ráfaga de 20) por ruta y, en `POST /sdl/{code}/events`, 5 por segundo (ráfaga de 20). Logs de acceso con `requestId`, `routeKey`, `status` y hora, sin IP ni agente de usuario. |
| Lambda HTTP (`ApiFunction`) | `nodejs22.x`, 128 MB, 10 s, concurrencia reservada (`ReservedConcurrency`, por defecto 5). Permisos solo de `GetItem`, `PutItem`, `DeleteItem`, `Query` y `UpdateItem` (contador de eventos) sobre su tabla. No exporta y no tiene `Scan`. |
| Lambda de exportación (`ExportFunction`) | `nodejs22.x`, 512 MB, 60 s, sin ruta HTTP. Es la única con `dynamodb:Scan` y con `s3:PutObject` sobre el bucket de exportaciones. |
| DynamoDB | Una tabla por demanda, cifrada, con recuperación a un punto en el tiempo, vencimiento automático (TTL, Time To Live) a 120 días en `expiresAt` y `DeletionPolicy: Retain`. |
| Bucket de exportaciones | Privado, con los cuatro bloqueos de acceso público, cifrado SSE-S3, `DeletionPolicy: Retain` y vencimiento de los objetos a los 120 días. |
| Políticas de los buckets | Los dos niegan cualquier acceso sin TLS (`aws:SecureTransport` igual a `false`); el del sitio conserva además la lectura para CloudFront. |
| Presupuesto | `AWS::Budgets::Budget` de 10 USD al mes, solo si se da `BudgetEmail`. Avisa por correo al 80 % y al 100 %; no corta el servicio. |
| Grupos de logs | Uno por función y uno para los logs de acceso de la API, con retención de 30 días. |

Parámetros: `ProjectName`, `SiteOrigin`, `ReservedConcurrency` y `BudgetEmail`. Salidas: `SiteUrl`, `ApiUrl`, `BucketName`, `DistributionId`, `FunctionName`, `ExportFunctionName` y `ExportBucketName`.

Limitaciones conocidas (desviaciones declaradas del prototipo):

- Con el certificado por defecto de CloudFront no se puede exigir TLS 1.2 como mínimo (D-V22): el tráfico es siempre HTTPS y los navegadores actuales no negocian TLS 1.0 ni 1.1, pero la plantilla no lo fija. Exigirlo requiere un dominio propio con certificado de ACM (AWS Certificate Manager) y `MinimumProtocolVersion: TLSv1.2_2021`.
- La `Content-Security-Policy` de la cabecera permite conectar a las APIs HTTP de API Gateway de la región (`https://*.execute-api.<región>.amazonaws.com`) y no solo a la de esta pila: poner la URL exacta crearía una dependencia circular entre la API (CORS) y CloudFront. La URL exacta la fija la etiqueta `<meta http-equiv="Content-Security-Policy">` que el build del sitio agrega a `index.html` cuando existe `VITE_RADAR_API_URL` (apartado 3, D-V32); el navegador aplica las dos políticas y queda la más estricta.
- Desde la versión 6.1, la misma política agrega los dominios que documenta Microsoft Clarity: `https://www.clarity.ms` y `https://*.clarity.ms` en `script-src`, y `https://*.clarity.ms` y `https://c.bing.com` en `connect-src` e `img-src`. `script-src` no lleva `'unsafe-inline'`: el sitio carga Clarity desde el código.
- `ReservedConcurrency` por defecto es 5. En cuentas del sandbox con poca concurrencia disponible, páselo en 0 y no se fija.

## Tiempo estimado

De 1 a 2 horas la primera vez (la distribución de CloudFront tarda unos 5 a 15 minutos en crearse). Los siguientes despliegues, unos minutos.

## 1. Códigos y conjuntos de los 5 SDL

Cada SDL tiene un código de 10 a 12 caracteres `A-Z` y `0-9`, al azar y sin relación con su nombre (D-V16). Genere los 5 con `crypto.randomInt`:

```bash
node -e 'const {randomInt:r}=require("node:crypto");const a="ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";for(let i=0;i<5;i++)console.log(Array.from({length:r(10,13)},()=>a[r(a.length)]).join(""))'
```

1. Copie el conjunto de cada SDL en `prototipo/web/datasets/sdl/<CÓDIGO>.json`. El nombre del archivo es el código y debe cumplir `^[A-Z0-9]{10,12}$`.
2. Cada archivo debe traer `"fictitious": true` en el primer nivel. Esos archivos están en `.gitignore` y no se suben a git (solo los dos de prueba).
3. Genere la lista blanca de ids que carga la Lambda (D-V14):

```bash
cd prototipo/deploy
node build-allowed-ids.mjs
```

El script revisa cada conjunto (nombre, validación y `"fictitious": true`), falla nombrando el archivo si alguno no cumple y escribe `prototipo/backend/src/allowed-ids.json` con los códigos y los ids de clientes y propuestas de cada uno. Ese archivo no va a git y la Lambda no arranca sin él. Acepta otra carpeta como argumento: `node build-allowed-ids.mjs <carpeta>`.

Ensaye primero con los dos conjuntos de prueba (`T4K2Q8M1ZP` y `T9Q7W3R5XN`) y cambie a los reales cuando el ensayo salga bien (apartado 4).

**Despliegue real: use `--release` y saque los códigos de prueba (D-V31).** Los códigos de prueba son públicos en el repositorio y no deben ser válidos en el despliegue para los SDL. Mueva `T4K2Q8M1ZP.json` y `T9Q7W3R5XN.json` fuera de `datasets/sdl/` (sin borrarlos; sirven para los ensayos) y genere la lista con `--release`, que falla nombrando el archivo si alguno sigue ahí:

```bash
mkdir -p ~/radar-mp-test-datasets
mv prototipo/web/datasets/sdl/T4K2Q8M1ZP.json prototipo/web/datasets/sdl/T9Q7W3R5XN.json ~/radar-mp-test-datasets/
cd prototipo/deploy
node build-allowed-ids.mjs --release
```

Sin `--release` (ensayos) el script los acepta. Haga el mismo movimiento antes de construir el sitio (apartado 3), para que tampoco entren al `dist/`.

## 2. Validar y desplegar la infraestructura

Corra `build-allowed-ids.mjs` (con `--release` en el despliegue real, apartado 1) antes de `sam build`: la función empaqueta `backend/src/`, que ya debe incluir `allowed-ids.json`.

```bash
cd prototipo/deploy
sam validate --lint
sam build
sam deploy --guided
```

En `sam deploy --guided`, responda:

- Stack Name: `radar-mp-proto` (o el que prefiera).
- AWS Region: la del sandbox.
- `ProjectName`: `radar-mp-proto` (por defecto; todos los nombres de recursos llevan este prefijo).
- `SiteOrigin`: déjelo vacío para usar el dominio de CloudFront. Solo se llena si el sitio tendrá un dominio propio (`https://dominio`, sin barra final).
- `ReservedConcurrency`: 5 por defecto; 0 si la cuenta no tiene concurrencia suficiente.
- `BudgetEmail`: el correo que recibirá el aviso del presupuesto de 10 USD al mes. Si queda vacío, no se crea el presupuesto; se recomienda ponerlo.
- Confirme la creación de roles de IAM (`CAPABILITY_IAM`) y guarde los valores en `samconfig.toml`. Ese archivo es local y está en `.gitignore`: no lo suba al repositorio.

Al terminar, `sam deploy` imprime las salidas. También se consultan con:

```bash
aws cloudformation describe-stacks --stack-name <stack> --query "Stacks[0].Outputs"
```

## 3. Construir y publicar el sitio

El sitio necesita la URL de la API en el momento de construirlo (`ApiUrl` de las salidas):

```bash
cd prototipo/web
npm ci
VITE_RADAR_DATASET=sdl VITE_RADAR_API_URL=<ApiUrl> npm run build
```

`<ApiUrl>` debe ser una URL `https://` (la salida `ApiUrl` de la plantilla ya lo es): use el valor tal cual, sin barra final. Con la variable, el build agrega a `index.html` una etiqueta `<meta http-equiv="Content-Security-Policy" content="connect-src 'self' <origen de la API>">` y falla si no es una URL `https://` válida (D-V32). Construya con los conjuntos de prueba ya fuera de `datasets/sdl/` (apartado 1).

El build falla si algún conjunto de `datasets/sdl/` no es ficticio o no pasa la validación, o si existe `fixtures/session.json`. Es el comportamiento esperado.

Publique y limpie la caché:

```bash
aws s3 sync dist/ s3://<BucketName> --delete
aws cloudfront create-invalidation --distribution-id <DistributionId> --paths "/*"
```

Si cambia solo la API, no hace falta volver a publicar el sitio. Si cambia un conjunto de datos o el sitio, repita este apartado.

## 4. Cambiar los conjuntos o los códigos

La lista de ids viaja dentro de la función, así que cada cambio de conjuntos o de códigos pide un despliegue nuevo:

```bash
cd prototipo/deploy
node build-allowed-ids.mjs --release
sam build
sam deploy
```

Después construya y publique el sitio otra vez (apartado 3). Un código que no está en `allowed-ids.json` recibe 404 «El enlace no es válido.»; un id de cliente o de propuesta que no es del conjunto del código recibe 404 «El recurso no existe.».

## 5. Enlaces por SDL

Cada SDL recibe su propio enlace; el código identifica, no autentica (D-V02):

```text
<SiteUrl>/main/radar-mp?sdl=<CÓDIGO>
```

Un código sin conjunto o con otro formato muestra «enlace no válido». Ensayo sugerido antes de enviarlos: abrir un enlace, clasificar una propuesta, recargar y comprobar que se conserva; revisar que el sitio redirige de `http` a `https`.

## 6. Exportar al final de la semana

No hay ruta HTTP de exportación: se invoca `ExportFunction`, que exige permisos de IAM, y esta escribe el archivo en el bucket de exportaciones (D-V20). Guarde primero la exportación y solo después borre nada.

```bash
mkdir -p ~/radar-mp-exports
aws lambda invoke \
  --function-name <ExportFunctionName> \
  --cli-binary-format raw-in-base64-out \
  --payload '{"action":"export","format":"csv"}' \
  ~/radar-mp-exports/salida.json
```

`salida.json` contiene `{ "bucket": "...", "key": "radar-mp-export-aaaa-mm-dd-hhmm.csv" }`. Si trae `"success": false`, revise la acción y el formato. Descargue el archivo:

```bash
aws s3 cp s3://<ExportBucketName>/<key> ~/radar-mp-exports/
```

Descargue siempre a `~/radar-mp-exports/`, fuera del repositorio (D-V37): las exportaciones traen texto libre de personas y no deben quedar en una carpeta que git vea. Como red de seguridad, el `.gitignore` de la raíz ignora `*.csv`, `salida*.json` y `radar-mp-export-*`. El bucket de exportaciones borra los objetos a los 120 días.

Con `"format":"json"` se obtienen los elementos tal como están en la tabla (incluye el contador de eventos de cada código, `COUNTER#events`). 

Columnas del CSV: `row_type,sdl_code,item_id,value,reason,detail,occurred_at`. Hay una fila por respuesta (`classification`, `cost_rating`, `cost_adjustment`, `search`) y por evento (`event`). En las filas `event`, `value` es el tipo del evento y `detail` lleva un JSON con el resto de sus campos; en `cost_adjustment`, `value` son las claves ajustadas y `detail` los pares.

Respaldo adicional de la tabla, por si la exportación falla:

```bash
aws dynamodb scan --table-name <ProjectName>-answers --output json > ~/radar-mp-exports/salida-respaldo.json
```

Clasificación de la información: las exportaciones contienen texto libre de los SDL (los motivos) y su uso por código. Se propone **GBM Sensitivo** (D-V21; se confirma con Seguridad, Q-V01): guárdelas donde indique Iván Castillero. Los datos sirven para evaluar el prototipo (los supuestos ASM-01 y ASM-02), no a las personas: no se comparten con sus líderes por persona.

## 7. Borrar todo al cerrar la validación

La tabla y el bucket de exportaciones llevan `Retain`: `sam delete` los deja, para que un descuido no borre las respuestas.

1. Exporte (apartado 6) y confirme que el archivo se abre.
2. Vacíe el bucket del sitio (la pila no borra un bucket con objetos):

   ```bash
   aws s3 rm s3://<BucketName> --recursive
   ```

3. Borre la pila (el sitio, la distribución, la API, las funciones y los grupos de logs):

   ```bash
   sam delete --stack-name <stack>
   ```

4. Borre a mano la tabla y el bucket de exportaciones, solo después de confirmar que tiene el archivo y, si quiere, el respaldo. **Primero desactive la recuperación a un punto en el tiempo** (PITR, Point-In-Time Recovery) y después borre la tabla (D-V29):

   ```bash
   aws dynamodb update-continuous-backups \
     --table-name <ProjectName>-answers \
     --point-in-time-recovery-specification PointInTimeRecoveryEnabled=false
   aws dynamodb delete-table --table-name <ProjectName>-answers
   aws s3 rb s3://<ExportBucketName> --force
   ```

   Si omite el primer paso, AWS conserva un respaldo de la tabla borrada durante 35 días: esa es la retención máxima de los datos tras el borrado y debe declararse como tal en la evidencia (Q-V03).

5. Guarde la evidencia del borrado según indique Iván Castillero (Q-V03).

Si se vuelve a desplegar con el mismo `ProjectName` mientras la tabla retenida sigue existiendo, CloudFormation falla por nombre repetido: bórrela a mano antes. Aunque se olvide, los elementos de la tabla vencen solos a los 120 días y los logs a los 30.

## Sitio estático con Clarity

La versión 6.1 publica el sitio como un solo archivo HTML sin backend, con Microsoft Clarity (grabación de sesiones y analítica de uso) y las respuestas guardadas en el navegador. Los datos del sitio son ficticios. Antes de enviar enlaces, Seguridad debe confirmar el envío de datos de uso a Microsoft (PA-V07).

1. Arme el archivo con el ID del proyecto de Clarity, que no es secreto pero va en la variable y no en el código:

   ```bash
   cd prototipo/web
   npm ci
   VITE_CLARITY_ID=<ID> npm run build:s3
   ```

   También puede dejar `VITE_CLARITY_ID=<ID>` en `prototipo/web/.env.local`, que no entra en git. `build:s3` falla si la variable no existe o no tiene el formato válido (6 a 20 letras minúsculas o dígitos). El resultado es `dist-s3/index.html`, con los mismos datos ficticios, Clarity y las respuestas en `localStorage`. `npm run build:html` no cambia: no lleva Clarity y sirve para abrir con doble clic.
2. Suba solo ese archivo al bucket del sitio estático (por ejemplo, `aws s3 cp dist-s3/index.html s3://<bucket>/index.html`). El sitio estático en S3 no tiene CSP, así que no cambia nada ahí; la CSP de la plantilla solo aplica al sitio detrás de CloudFront.
3. Cada SDL recibe su enlace con una etiqueta corta antes del `#`: `<URL del sitio>/?sdl=<etiqueta>#/main/radar-mp` (por ejemplo `?sdl=sdl1`). La etiqueta va en minúsculas, de 1 a 20 letras, dígitos o guiones; si falta o no cumple, la sesión queda como `sin-etiqueta`. Use un alias, nunca el nombre ni el correo, y guarde la lista alias-persona fuera del repositorio y de Clarity (PA-V08). La etiqueta aparece en Clarity como la etiqueta `sdl` y como nombre amigable de la sesión.
4. En el proyecto de Clarity, vaya a Settings → Masking y elija Relaxed: no enmascara el texto de la página, y los campos de entrada y las listas desplegables se enmascaran siempre (por eso el motivo escrito no se ve en la grabación, pero sí llega como etiqueta). Los cambios de enmascaramiento tardan hasta 1 hora y no son retroactivos.
5. Clarity guarda las grabaciones 30 días; las marcadas como favoritas, hasta 9 meses. Marque como favoritas las grabaciones importantes antes de los 30 días.

Las respuestas de cada SDL quedan en su navegador con la clave `radar-mp:<etiqueta>`: cambiar de navegador, de equipo o borrar los datos del sitio las pierde. Clarity admite hasta 128 etiquetas por página, así que una sesión muy larga puede dejar de registrar etiquetas; las grabaciones y los eventos siguen. Los datos de Clarity pueden tardar hasta 2 horas en aparecer.

## Límites por ruta y costo

El límite de la etapa (10 por segundo, ráfaga de 20) aplica a cada ruta por separado, no al total: con 6 rutas, hasta unas 55 solicitudes por segundo en conjunto (5 rutas a 10 y la de eventos a 5). `POST /sdl/{code}/events` tiene su propio límite (5 por segundo, ráfaga de 20), y cada código guarda como máximo 5000 eventos (después responde 429 sin guardar). La concurrencia reservada de la Lambda HTTP (`ReservedConcurrency`) limita cuántas ejecuciones corren a la vez.

## Costo estimado

Uso normal (5 usuarios durante una semana): centavos de dólar. La Lambda, DynamoDB por demanda, API Gateway y CloudWatch quedan por debajo de la capa gratuita o de unos pocos centavos, y CloudFront y S3 mueven unos megabytes. Se espera menos de 1 USD; compruébelo en Cost Explorer al terminar.

Costo con abuso: el código del enlace y la URL de la API son públicos por diseño, así que alguien podría enviar tráfico sin parar. Con las solicitudes aceptadas al ritmo máximo permitido (unas 55 por segundo sin descanso durante una semana, unos 33 millones), y con los precios de lista aproximados de AWS (API Gateway HTTP alrededor de 1 USD por millón de solicitudes, más Lambda y DynamoDB), el orden de magnitud es de decenas de dólares, no de centavos. Es un cálculo de techo, no una predicción: confirme los precios vigentes en la calculadora de AWS. Las defensas son el límite por ruta, el tope de 5000 eventos por código, la concurrencia reservada y el presupuesto de 10 USD al mes (`BudgetEmail`), que avisa pero no corta el servicio, y con un retraso de horas. Si llega el aviso, revise los logs y, si hace falta, ponga `ReservedConcurrency` en 1 o borre la pila.

## Registros y problemas frecuentes

- Los logs de la función HTTP están en `/aws/lambda/<ProjectName>-api`: una línea JSON por solicitud con `level` (`info` en 2xx, `warn` en 4xx y 429, `error` en 5xx), `requestId`, ruta, código del SDL y estado. Nunca llevan cuerpos, motivos ni cabeceras. El código del SDL sí queda en los logs (es un seudónimo).
- Los logs de acceso de la API están en `/aws/vendedlogs/apigateway/<ProjectName>-access`: `requestId`, `routeKey`, `status` y hora, sin IP ni agente de usuario. Sirven para ver los 429 que rechaza API Gateway antes de llegar a la Lambda.
- Error de CORS en el navegador: `SiteOrigin` no coincide con el origen real del sitio (debe ser `https://dominio`, sin barra final).
- 404 «El enlace no es válido.» desde la API: el código no está en `allowed-ids.json`; revise que corrió `build-allowed-ids.mjs` y `sam build` antes de desplegar.
- La función falla con «No se pudo leer allowed-ids.json»: falta el archivo en el paquete; corra `build-allowed-ids.mjs` y vuelva a hacer `sam build`.
- 429 desde la API: se superó el límite de la ruta; en `POST /sdl/{code}/events` también aparece con «Se alcanzó el límite de eventos.» (el portal lo ignora).
- El sitio muestra una versión vieja: falta la invalidación de CloudFront.
- `sam build` empaqueta `backend/src/` (sin las pruebas); la función no instala dependencias (usa el AWS SDK del runtime).
