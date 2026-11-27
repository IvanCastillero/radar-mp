# Encargo para la sesión de plataforma: versión 5 (semana de uso con 5 SDL)

De: sesión gestora, con las decisiones de Iván Castillero del 2026-11-27.
Para: sesión de plataforma. Se pega después de su prompt de arranque (`proto/sesiones.md`, sección 2).

## Para qué

Durante una semana, 5 SDL usan el portal solos, cada uno con su enlace, publicado en S3 del sandbox de AWS del equipo y con datos ficticios. Después hay una entrevista con cada uno. El enlace llega con un mensaje directo de Teams que explica qué hacer, así que no hace falta una guía dentro del sitio. El portal debe guardar lo que cada SDL hace y responde. Un dev del equipo revisa y despliega, con el menor esfuerzo posible: tú escribes todo, incluida la infraestructura y su guía de despliegue.

## Qué cambia

### 1. Aviso de datos ficticios y de uso en computadora

- Una franja fija arriba, en todas las pestañas y estados (también en carga, error y «sin acceso»), que no se puede cerrar. Texto: «Todos los datos de este sitio son ficticios, generados para probar el prototipo. No corresponden a clientes, personas ni contratos reales.»
- Debe verse a primera vista: color de advertencia de la paleta GBM permitida, contraste suficiente y sin depender solo del color.
- En pantallas de menos de 1024 px de ancho, un aviso adicional: «Este prototipo está pensado para usarse en computadora.» No se adapta a celular: queda fuera de alcance.
- El ModuleHeader ya dice «Prototipo · datos de ejemplo»; ajústalo para que no contradiga ni duplique la franja.

### 2. Enlace por SDL con código seudónimo

- El enlace es `<sitio>/main/radar-mp?sdl=<CÓDIGO>`, con códigos de 4 a 6 caracteres en mayúsculas y números, que no se deduzcan del nombre.
- Cada código tiene su propio conjunto de datos ficticios (sus clientes). Los 5 conjuntos los produce la sesión de datos. Mientras no lleguen, crea 2 variantes de `demo.json` para probar.
- El código se conserva al navegar entre pestañas: `buildSearch` lo mantiene.
- Un código que falta o que no existe muestra una pantalla: «Este enlace no es válido. Pide tu enlace a quien te invitó.» No carga datos.
- El código es para identificar quién hizo qué, no es autenticación. Decláralo así en la spec.
- **Build con datos ficticios:** hoy el build rechaza `session.json` a propósito. Cambia la regla:
  - el build incluye solo conjuntos marcados como ficticios (por ejemplo, `"fictitious": true` en el conjunto);
  - el validador lo exige;
  - el build falla si algún conjunto incluido no lo trae.
  - La protección para `session.json` con datos reales se mantiene.

### 3. Guardar respuestas y uso (backend mínimo)

- **Lo que se guarda, por código de SDL:**
  - la clasificación «¿Qué harías?» con su motivo;
  - la calificación «¿El costo es creíble?» con su motivo;
  - los ajustes de supuestos;
  - eventos de uso con fecha y hora: abrir el sitio, cambiar de pestaña, abrir un cliente, guardar una clasificación, calificar un costo, ajustar supuestos, pulsar «Buscar propuestas».
- Al volver a entrar, el SDL ve lo que ya había respondido.
- **Arquitectura sugerida,** con el menor esfuerzo para el dev:
  - API Gateway HTTP API, una Lambda (Node 20) y una tabla de DynamoDB, en una sola plantilla (AWS SAM o CloudFormation), con la región y los nombres como parámetros.
  - CORS solo para el origen del sitio.
  - Sin secretos en el frontend.
  - Límites de tamaño y validación de entrada en la Lambda (guía, sección 9).
  - Un endpoint de lectura para exportar todo a CSV o JSON al final de la semana, que use el dev o Iván, no los SDL.
- **El frontend sigue el patrón componente → service → apiClient.**
  - La URL del backend llega por `VITE_RADAR_API_URL`.
  - Sin esa variable, el portal funciona como hoy (memoria), para desarrollo y pruebas locales.
- **Plan B si el dev no puede montar el backend:**
  - los mismos eventos van a Google Analytics 4, con el código del SDL como propiedad de usuario y sin textos de propuestas ni datos de clientes;
  - las respuestas se guardan en el navegador (`localStorage`) para no perderlas al recargar, y se declara como desviación de D-06, aceptable porque los datos son ficticios.
  - Deja el plan B diseñado en la spec; impleméntalo solo si Iván lo confirma.
- **Despliegue del sitio:**
  - `npm run build` y `aws s3 sync` a un bucket del sandbox, sin listado público;
  - si el dev lo prefiere, CloudFront delante.
  - Escribe `prototipo/deploy/README.md` con los pasos para el dev: qué crea la plantilla, qué variables poner, cómo publicar una nueva versión, cómo borrar todo al terminar y una estimación de tiempo.

### 5. Aclarar el botón «Buscar propuestas»

Sigue siendo simulado. El SDL, usándolo solo, debe entender que no está roto:
- junto al botón, un texto corto: «Simulado en el prototipo»;
- el aviso después de pulsarlo: «En el prototipo la búsqueda es simulada: las propuestas ya están cargadas. En la versión final, esto analizaría los informes y bitácoras más recientes del cliente.»
- El clic se registra como evento: interesa saber si lo usan.

### 7. Resumen sin exportaciones cuando hay backend

- Con backend activo, la pestaña «Resumen de la sesión» muestra el resumen, pero sin los botones «Exportar resumen» ni «Exportar calificaciones del costo»: las respuestas ya se guardan solas. También sale el aviso de `beforeunload`.
- Sin backend (modo local), todo queda como hoy.

### 9. Detalles conocidos

- Singular y plural: «1 propuesta nueva», no «1 propuestas nuevas». Revisa todos los textos con conteos.
- Las fechas se muestran en la zona horaria del navegador del SDL, no en UTC.
- El modal de motivo, el de «¿Qué harías?» y el de «¿El costo es creíble?», no borra el texto escrito hasta confirmar que se guardó. Si falla el guardado, el texto sigue ahí.

## Fuera de alcance

- La guía de bienvenida dentro del sitio (va en el mensaje de Teams).
- La versión para celular.
- La caja de comentarios por propuesta: decisión pendiente de Iván.
- Las bitácoras en el portal: pendiente, hasta que se consigan.
- Login real (Cognito o SSO).
- Cambios a la lógica de costo: los hace la sesión de calculadora.

## Cómo trabajar

1. Confirma en `proto/00-seguimiento.md` que tienes el turno de edición de `prototipo/web/`. Si hay repositorio git, trabaja en una rama `feat/v5-semana-de-uso`.
2. Escribe la spec y la matriz versión 5: secciones nuevas, criterios de aceptación y casos de prueba para cada punto. Declara las desviaciones.
3. Detente y pide a Iván que apruebe con `aprobar.py`. Tú no lo ejecutas.
4. Construye guiado por pruebas, deja `npm run test:ci` en verde y corre `verify.py`. Pide al subagente `proto-auditor` una revisión de seguridad del backend.
5. Verifica el portal en el navegador en modo local. El backend se prueba con pruebas unitarias de la Lambda; no se despliega nada sin permiso.
6. Reporta: qué cambió, pruebas, hallazgos del auditor, qué necesita el dev y qué falta.
