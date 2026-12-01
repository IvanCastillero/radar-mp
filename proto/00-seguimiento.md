# Seguimiento del proyecto: Radar MP

Última actualización: 2026-11-29. La lleva la sesión gestora del proyecto (Product Manager). Uso interno de GBM. Panel visual: página privada «Radar MP · Seguimiento» en claude.ai, https://claude.ai/artifact/Po28JxrrMVdXnrsXbUvdFj (pendientes, sprints, frentes y diagrama del flujo).

## 1. Dónde estamos

- **Prototipo:** versión 5.2 construida en la rama `feat/v5-semana-de-uso`, con el PR [IvanCastillero/radar-mp#2](https://github.com/IvanCastillero/radar-mp/pull/2) abierto hacia `main` y **sin integrar**. Spec y matriz 5.2 aprobadas por Iván Castillero el 2026-11-27.
  - Agrega: franja de datos ficticios, enlace por SDL con código seudónimo, backend mínimo en AWS (API Gateway, Lambda en Node 22 y DynamoDB en una plantilla SAM), registro de uso y guía de despliegue para el dev (`prototipo/deploy/README.md`).
  - Pruebas: 347 del sitio y 109 del backend en verde; `verify.py` sin hallazgos; dos auditorías de seguridad incorporadas.
  - Todavía no se ha desplegado: corre solo en `localhost`.
  - En `main` sigue la versión 4 (199 pruebas).
- **Etapa:** versión 5.2 lista para el ensayo del dev en el sandbox antes de liberar el sitio a los SDL.
- **Supuestos a validar:**
  - **ASM-01:** el SDL reconoce como correctas las propuestas priorizadas y actúa sobre ellas. Se mide con «¿Qué harías?».
  - **ASM-02:** el SDL considera creíble el costo de no actuar y lo usaría con el cliente. Se mide con «¿El costo es creíble?».

## 2. Plan de validación (cambió el 2026-11-27)

Reemplaza las sesiones acompañadas de 30 minutos.

1. **Liberar el sitio a los 5 SDL durante 1 semana**, en un enlace en el sandbox de AWS del equipo (S3). Un dev del equipo evalúa y configura con el menor esfuerzo posible. Claude prepara el código, la infraestructura y las instrucciones.
2. **Medir el uso:** si entraron, cuántas veces y qué hicieron.
   - Si el dev aprueba el backend mínimo, los eventos de uso se guardan en ese mismo backend.
   - Si no, la gestora elige la opción más simple: Google Analytics 4 sin datos de clientes, porque los datos son ficticios.
3. **Capturar sus respuestas** («¿Qué harías?», «¿El costo es creíble?» y los ajustes) en un backend mínimo en el sandbox, por ejemplo AWS Lambda con DynamoDB.
   - Claude lo escribe; el dev lo revisa y lo despliega.
   - **Pendiente:** que el dev confirme si es posible.
4. **Datos solo ficticios y realistas.**
   - Se generan con IA a partir de PDF de mantenimiento preventivo, y de bitácoras si se consiguen, que se anonimizan y se multiplican.
   - El sitio muestra un **aviso grande y evidente**: toda la información es ficticia y está generada para probar el prototipo.
5. **Una sesión de feedback con cada SDL** después de la semana. El guion de 30 minutos de `04-cierre.md` se adapta a entrevista: cómo lo usaron y qué opinan.

**Qué implica para el prototipo** (spec versión 5, aprobada y construida como 5.2; ver sección 3):
- Guardar las respuestas en un backend en lugar de en memoria.
- Un enlace por SDL, por ejemplo con un código seudónimo, para saber quién usó qué.
- Registro de eventos de uso.
- Aviso de datos ficticios.
- Que el build incluya los datos ficticios: hoy el build rechaza `session.json` a propósito.
- Mostrar las bitácoras en el portal, si se consiguen (por definir qué se muestra). **No entró en la 5.2.**
- Los ajustes de Iván al prototipo, por recopilar. **La 5.2 incluye los del encargo del 2026-11-27; los que falten van en otra versión.**

**Qué quedó en la 5.2** (spec `proto/03-spec.md`, sección 10):
- Respuestas y eventos de uso se guardan por código de SDL en DynamoDB; al volver, el SDL ve lo que respondió. Sin backend, el portal funciona en memoria como la versión 4.
- Códigos de 10 a 12 caracteres al azar; el código identifica, no autentica (desviación D-V02).
- El build solo publica conjuntos con `"fictitious": true`; `session.json` sigue bloqueado.
- Exportación al final de la semana por una función aparte, solo con permisos de AWS; los SDL no pueden leer los datos de otros.
- Plan B (Google Analytics 4 y `localStorage`) diseñado, no construido; solo si el dev no puede montar el backend.
- Clasificación propuesta: **GBM Sensitivo** (uso y motivos de empleados identificables por su código). Fin declarado: evaluar el prototipo, no a las personas.

## 3. Frentes y sesiones

| Frente | Sesión de Claude | Alcance | Estado |
|---|---|---|---|
| Gestión del proyecto | Esta sesión (gestora) | Seguimiento, coordinación, turnos de edición, preparación de decisiones | Activa |
| Calculadora | «Calculadora de riesgos (costo de no actuar)» | Pestaña Propuestas y costo: cálculo, supuestos, categorías | v4 construida; espera la decisión de PA-C09 |
| Plataforma | «Plataforma» (rama `feat/v5-semana-de-uso`, en su worktree) | Ajustes del portal, aviso de datos ficticios, enlace por SDL, backend mínimo, analítica, despliegue en S3 | v5.2 construida; PR #2 abierto sin integrar; espera el ensayo del dev |
| Generación de datos | «Skills de Claude que generan propuestas Radar MP» y «Generar propuestas Radar MP» | PDF y bitácoras ficticios realistas con IA; de ahí, `session.json` por SDL | Espera los PDF que pidió Iván |
| Validación con SDL | Recomendada, sin abrir | Plan de la semana, guion de entrevista, análisis de uso y respuestas, decisión | Sin abrir |
| Arquitectura del MVP | No se abre todavía | SDD, modelado de amenazas, tarea programada, integraciones | Después de decidir ASM-01 y ASM-02 |

**Regla de edición:** desde el 2026-11-27 el proyecto está en git. Cada sesión que edita código trabaja en su propia rama (`feat/...`), en un worktree, y se integra a `main` solo con permiso de Iván. Mientras alguna sesión trabaje directamente en la carpeta, sigue el turno de abajo.

| Turno de edición en `prototipo/web/` | Desde |
|---|---|
| Libre. La sesión de plataforma trabajó en su worktree y rama (`feat/v5-semana-de-uso`), no en la carpeta compartida. | 2026-11-27 |

## 4. Bloqueos para liberar el sitio a los SDL

| # | Bloqueo | Responsable | Estado |
|---|---|---|---|
| 1 | Confirmar con el dev si puede revisar y desplegar el backend mínimo y el sitio con poco esfuerzo, y que haga el ensayo: `sam validate --lint`, despliegue de prueba y recorrido con un código (`prototipo/deploy/README.md`, estimado 1 a 2 horas). También confirmar que el sandbox permite CloudFront, API Gateway, Lambda, DynamoDB y AWS Budgets, y en qué región (Q-V02) | Iván Castillero, con el dev del equipo | Abierto; el código y la guía ya están listos |
| 2 | Recibir los PDF de mantenimiento preventivo pedidos, y las bitácoras si se consiguen | Iván Castillero | Abierto |
| 3 | PA-08: permiso de Seguridad para pasar los PDF reales por Claude corporativo para anonimizarlos. Sigue aplicando aunque el sitio publique solo datos ficticios | Iván Castillero | Abierto |
| 4 | Visto bueno de Seguridad o del dueño del sandbox para publicar el sitio con datos ficticios, y para guardar uso y respuestas. Incluye confirmar la clasificación GBM Sensitivo (Q-V01) y las desviaciones declaradas: sin autenticación (D-V02), TLS por defecto de CloudFront (D-V22) | Iván Castillero | Abierto |
| 5 | PA-06: confirmar los 5 SDL y la semana de uso | Iván Castillero | Abierto |
| 6 | Lista de ajustes al prototipo que quiere Iván | Iván Castillero | Abierto |
| 7 | Spec versión 5 aprobada por Iván | Iván Castillero | **Hecho el 2026-11-27:** aprobada y construida como 5.2 |
| 8 | Los 5 conjuntos ficticios, uno por SDL, nombrados con el código de cada uno (`prototipo/web/datasets/sdl/<CÓDIGO>.json`, con `"fictitious": true`), y la relación código-persona fuera del repositorio (PA-V02) | Iván Castillero y la sesión de datos | Abierto; espera 2 y 3 |
| 9 | Integrar el PR #2 a `main` | Iván Castillero | Abierto; después del ensayo del dev |

## 5. Decisiones pendientes que no bloquean

| ID | Decisión | Responsable | Nota |
|---|---|---|---|
| PA-05 y PA-C01 | Criterio de prioridad, frases de riesgo y valores de la tabla de supuestos | Álvaro Baudrit, Roberto Chiclote | Las cifras de costo siguen siendo de ejemplo |
| PA-C09 | Consolidar las 11 categorías de costo en unas 6 | Iván Castillero, con Álvaro Baudrit | Propuesta en `calculadora/05-propuesta-categorias.md` |
| PA-C02 | Tarifa interna de horas extra de GBM y moneda | Roberto Chiclote | |
| PA-C07 | Si «Otros costos directos» incluye multas que paga GBM | Roberto Chiclote | Cambiaría la fórmula |
| PA-C04 | Que los skills entreguen la categoría de cada propuesta | Sesión de generación de datos | Mientras tanto se deduce |
| PA-04 | Umbrales de éxito y refutación de ASM-01 | Iván Castillero, con Roberto Chiclote | Revisar: con uso libre durante una semana, las señales cambian |
| PA-01 | Quién aprueba la desviación del PDD y cuándo | Iván Castillero, con Roberto Chiclote | |
| Q-02 y Q-C02 | Quién borra los PDF reales, los datos y los CSV al cerrar, y con qué evidencia | Iván Castillero | |
| PA-10 | Guardar historial de clasificaciones o solo la última | Iván Castillero | La 5.2 propone cerrarlo (D-V08): se guarda la última respuesta y el historial queda en los eventos, sin motivos |
| PA-V01 | Activar el plan B (Google Analytics 4 y `localStorage`) | Iván Castillero | Solo si el dev no puede montar el backend |
| — | Si la franja de datos ficticios debe destacar más | Iván Castillero | La paleta de la guía no tiene color de advertencia; hoy es menta con texto azul oscuro |
| — | La tabla de «Propuestas y costo» no cabe a 1024 px (la columna «Tu evaluación» queda cortada) | Plataforma y Calculadora | Viene de la versión 4; los SDL la usarán solos |
| — | Repositorio git | Iván Castillero | **Hecho el 2026-11-27:** privado en github.com/IvanCastillero/radar-mp, rama `main`. Quedan fuera los datos reales, las entrevistas, las transcripciones, `contexto/` y `minutas/`. La guía de GBM pide Azure DevOps; si el proyecto pasa a MVP, se migra allá. |

## 6. Plan por sprints (propuesto, fechas por confirmar)

| Sprint | Fechas | Objetivo | Entregables |
|---|---|---|---|
| S1 | 30-nov a 4-dic | Definir y preparar | Ajustes de Iván recopilados; respuesta del dev; ~~spec v5 aprobada~~ (hecho, adelantado: portal v5.2 ya construido); PDF ficticios del primer cliente |
| S2 | 7-dic a 11-dic | Construir y desplegar | ~~Portal v5 (aviso, enlace por SDL, backend, analítica)~~ (hecho como 5.2); datos ficticios para los 5 SDL; ensayo del dev y sitio desplegado en el sandbox; ensayo interno |
| S3 | 14-dic a 18-dic | Semana de uso | Enlaces enviados a los 5 SDL; seguimiento diario del uso |
| S4 | 11-ene a 15-ene | Feedback y decisión | 5 entrevistas; análisis; decisión de ASM-01 y ASM-02 |

Riesgo de calendario: entre el 21-dic y el 8-ene hay fiestas. Si S1 o S2 se atrasan, conviene mover la semana de uso a enero en lugar de cruzarla con las fiestas.

## 7. Bitácora

| Fecha | Qué pasó |
|---|---|
| 2026-11-09 | Prototipo v1 aprobado (extractor de recomendaciones). |
| 2026-11-12 | v2: propuestas generadas con skills de Claude, botón «Buscar propuestas» simulado. v2.1: se retira la vista previa del correo. v3: la calculadora se une al portal. |
| 2026-11-14 | v4 aprobada: una sola pestaña, «Propuestas y costo», con dos preguntas por propuesta. |
| 2026-11-27 | Esta sesión pasa a ser la gestora. Guion unificado de 30 minutos. Cambia el plan de validación: sitio liberado 1 semana a 5 SDL en S3, con datos ficticios, analítica y entrevista posterior. |
| 2026-11-27 | Sesión de plataforma: spec v5 aprobada y construida. Dos auditorías de seguridad llevan a las revisiones 5.1 y 5.2, también aprobadas. |
| 2026-11-29 | Versión 5.2 en la rama `feat/v5-semana-de-uso`, empujada a GitHub con el PR #2 hacia `main`, sin integrar. Siguiente paso: ensayo del dev en el sandbox. |
