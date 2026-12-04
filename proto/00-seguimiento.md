# Seguimiento del proyecto: Radar MP

Última actualización: 2026-12-04. La lleva la sesión gestora del proyecto (Product Manager). Uso interno de GBM. Panel visual: página privada «Radar MP · Seguimiento» en claude.ai, https://claude.ai/artifact/Po28JxrrMVdXnrsXbUvdFj (pendientes, sprints, frentes y diagrama del flujo).

## 1. Dónde estamos

- **Prototipo:** versión 6 en `main` (PR #3, 2026-12-04), sobre la 5.2 a 5.5 (PR #2, 2026-12-01). Spec y matriz v6 aprobadas por Iván Castillero el 2026-12-04.
  - La 5.2 agrega: franja de datos ficticios, enlace por SDL con código seudónimo, backend mínimo en AWS (API Gateway, Lambda en Node 22 y DynamoDB en una plantilla SAM), registro de uso y guía de despliegue para el dev (`prototipo/deploy/README.md`).
  - La 6 agrega las mejoras del feedback del 4-dic: clic en la fila del cliente, producto por propuesta con filtro, más países y la vista «Estado de los servicios» (sección 8).
  - Pruebas: 462 del sitio y 114 del backend en verde; `verify.py` sin hallazgos; dos auditorías de seguridad incorporadas en la 5.2.
  - Despliegue: el dev desplegó la v4 por error; falta volver a desplegar desde `main` con los 5 conjuntos de los SDL.
- **Etapa:** redespliegue del dev en el sandbox y envío del enlace a los SDL, previsto para el lunes 7-dic.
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
| Calculadora | «Calculadora de riesgos (costo de no actuar)» | Pestaña Propuestas y costo: cálculo, supuestos, categorías | Revisiones 5.3 (textos) y 5.4 (desborde, balance interno) hechas e integradas en `main` (PR #2). Pendientes menores: «≈ 55 %» en dos líneas y punto 6 de la guía. Siguen PA-C09, PA-C01 y PA-C07 |
| Plataforma | Sesión de plataforma | Ajustes del portal, aviso de datos ficticios, enlace por SDL, backend mínimo, analítica, despliegue en S3 | v6 integrada a `main` el 2026-12-04 (PR #3, commit 8f032bb): mejoras F-1 a F-4. 462 pruebas del sitio y 114 del backend en verde; `verify.py` sin hallazgos |
| Generación de datos | «Skills de Claude que generan propuestas Radar MP» y «Generar propuestas Radar MP» | PDF y bitácoras ficticios realistas con IA; de ahí, `session.json` por SDL | 5 conjuntos regenerados con el esquema v6 (producto, inventario de servicios, 7 países); están fuera de git y se entregan al dev aparte. Los skills están en la rama local `feat/skills-conjuntos-sdl-v5` (commit 5d2efb3), sin subir a GitHub |
| Validación con SDL | Recomendada, sin abrir | Plan de la semana, guion de entrevista, análisis de uso y respuestas, decisión | Sin abrir |
| Arquitectura del MVP | No se abre todavía | SDD, modelado de amenazas, tarea programada, integraciones | Después de decidir ASM-01 y ASM-02 |

**Regla de edición:** desde el 2026-11-27 el proyecto está en git. Cada sesión que edita código trabaja en su propia rama (`feat/...`), en un worktree, y se integra a `main` solo con permiso de Iván. Mientras alguna sesión trabaje directamente en la carpeta, sigue el turno de abajo.

| Turno de edición en `prototipo/web/` | Desde |
|---|---|
| Libre. La sesión de plataforma trabajó en su worktree y rama (`feat/v5-semana-de-uso`), no en la carpeta compartida. | 2026-11-27 |

## 4. Bloqueos para liberar el sitio a los SDL

| # | Bloqueo | Responsable | Estado |
|---|---|---|---|
| 1 | Que el dev despliegue el backend mínimo y el sitio en el sandbox con poco esfuerzo (`prototipo/deploy/README.md`). También confirmar que el sandbox permite CloudFront, API Gateway, Lambda, DynamoDB y AWS Budgets, y en qué región (Q-V02) | Iván Castillero, con el dev del equipo | En curso: el dev desplegó, pero desde `main` con la v4. `main` ya tiene la v6 (PR #3); falta que copie los 5 archivos de los SDL y vuelva a desplegar (backend y sitio) |
| 2 | Recibir los PDF de mantenimiento preventivo pedidos, y las bitácoras si se consiguen | Iván Castillero | Abierto |
| 3 | PA-08: permiso de Seguridad para pasar los PDF reales por Claude corporativo para anonimizarlos. Sigue aplicando aunque el sitio publique solo datos ficticios | Iván Castillero | Abierto |
| 4 | Visto bueno de Seguridad o del dueño del sandbox para publicar el sitio con datos ficticios, y para guardar uso y respuestas. Incluye confirmar la clasificación GBM Sensitivo (Q-V01) y las desviaciones declaradas: sin autenticación (D-V02), TLS por defecto de CloudFront (D-V22) | Iván Castillero | Abierto |
| 5 | PA-06: confirmar los 5 SDL y la semana de uso | Iván Castillero | Abierto |
| 6 | Lista de ajustes al prototipo que quiere Iván | Iván Castillero | En parte resuelto: la v5.2 cubre los ajustes de plataforma y la 5.3 los textos de la calculadora. Del feedback del 4-dic salen 4 mejoras más (ver sección 8) |
| 7 | Spec versión 6 (mejoras del feedback) aprobada por Iván en su terminal | Iván Castillero | Hecho el 2026-12-04 |
| 8 | Los 5 conjuntos ficticios, uno por SDL, nombrados con el código de cada uno (`prototipo/web/datasets/sdl/<CÓDIGO>.json`, con `"fictitious": true`), y la relación código-persona fuera del repositorio (PA-V02) | Iván Castillero y la sesión de datos | Hecho el 2026-12-04 con el esquema v6; fuera de git, se entregan al dev aparte |
| 9 | Integrar a `main` el PR #2 (v5) y el PR #3 (v6) | Iván Castillero | Hecho: PR #2 el 2026-12-01 y PR #3 el 2026-12-04 |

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
| — | La tabla de «Propuestas y costo» no cabe a 1024 px (la columna «Tu evaluación» queda cortada) | Plataforma y Calculadora | Desde la 5.4 nada se desborda a 1024 px: la tabla se desplaza de lado (revisado por la calculadora el 2026-12-04) |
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
| 2026-12-04 | Versión 6 integrada a `main` (PR #3, commit 8f032bb), con las mejoras F-1 a F-4 y los 5 conjuntos regenerados (fuera de git). Falta que el dev copie los 5 archivos y vuelva a desplegar. |
| 2026-12-04 | Sesión de feedback del prototipo con dos personas del equipo de servicio, sobre el HTML. Salen 4 mejoras (sección 8) y se confirma enviar el enlace a los SDL el lunes 7-dic. Encargos entregados a plataforma, datos y calculadora. |
| 2026-12-01 | El dev desplegó desde `main`, que tenía la v4. Se integró el PR #2 a `main` (commit 01808e2, v5.2 a v5.5). Falta que el dev vuelva a desplegar. |
| 2026-11-09 | Prototipo v1 aprobado (extractor de recomendaciones). |
| 2026-11-12 | v2: propuestas generadas con skills de Claude, botón «Buscar propuestas» simulado. v2.1: se retira la vista previa del correo. v3: la calculadora se une al portal. |
| 2026-11-14 | v4 aprobada: una sola pestaña, «Propuestas y costo», con dos preguntas por propuesta. |
| 2026-11-30 | Calculadora 5.4 (sin desborde; el balance pasa a dato interno, sin veredicto), commit 7033e90 en `feat/calculadora-5-4`. La 5.3 y la 5.4 ya están en `feat/v5-semana-de-uso`; falta integrarlas a `main` (decisión de Iván). Para una próxima revisión: el «≈ 55 %» que se parte en dos líneas y el punto 6 de la guía, que todavía dice «balance». |
| 2026-11-30 | Decisión de Iván: el HTML de un solo archivo (`generacion/html/radar-mp-prototipo.html`) se envía hoy a distintas personas para pruebas informales. No guarda respuestas ni registra el uso, así que la retroalimentación se recoge por Teams. El lanzamiento oficial a los 5 SDL sigue siendo el sitio en S3 (v5.2) con el dev. |
| 2026-11-30 | Calculadora 5.3 aprobada (rama `feat/calculadora-textos-5-3`): las columnas pasan a «Pérdida esperada si no se actúa (12 meses)» e «Inversión para actuar», con el desglose «Probabilidad de que ocurra · Si ocurre», ayudas por supuesto, descripción de categorías y la guía «Cómo leer esta tabla». Sin cambios de lógica ni de datos. Sesión de datos: 5 conjuntos ficticios por SDL (13 clientes, 53 propuestas, 18 altas) en `generacion/sdl-2026-11`, y un HTML de un solo archivo en la rama `feat/html-compartible`. |
| 2026-11-29 | Versión 5.2 del portal construida (backend, plantilla SAM, enlace por SDL, franja de datos ficticios); PR #2 abierto. |
| 2026-11-27 | Esta sesión pasa a ser la gestora. Guion unificado de 30 minutos. Cambia el plan de validación: sitio liberado 1 semana a 5 SDL en S3, con datos ficticios, analítica y entrevista posterior. |
| 2026-11-27 | Sesión de plataforma: spec v5 aprobada y construida. Dos auditorías de seguridad llevan a las revisiones 5.1 y 5.2, también aprobadas. |
| 2026-11-29 | Versión 5.2 en la rama `feat/v5-semana-de-uso`, empujada a GitHub con el PR #2 hacia `main`, sin integrar. Siguiente paso: ensayo del dev en el sandbox. |

## 8. Mejoras del feedback del 4-dic

Fuente: reunión de feedback del prototipo (transcripción fuera de git). Envío del enlace a los SDL previsto para el lunes 7-dic.

| # | Mejora | Sesión | Para el lunes | Estado |
|---|---|---|---|---|
| F-1 | Al hacer clic en un cliente se abren sus propuestas, no solo con el botón «Ver propuestas» | Plataforma | Sí | Hecha, en `main` (PR #3) |
| F-2 | Columna y filtro «Producto» en cada propuesta | Plataforma (esquema y vista), datos (campo) y calculadora (revisión) | Sí | Hecha, en `main` (PR #3). La calculadora confirmó que no cambia el cálculo ni desborda a 1024 px |
| F-3 | Clientes de más países, para que el filtro por país tenga sentido | Datos | Sí | Hecha: 5 conjuntos con 7 países, fuera de git; se entregan al dev aparte |
| F-4 | Vista «Estado de los servicios» por cliente: producto, versión, última actualización y fuente (MP o SR/CR de la bitácora) | Plataforma y datos | Sí | Hecha, en `main` (PR #3) |

Pendiente de decisión de Iván: el texto que propuso la calculadora para presentar el costo como estimación (sin implementar).

Orden: la plataforma define el esquema en la spec v6, Iván la aprueba en su terminal, datos regenera los 5 conjuntos, la plataforma construye y la calculadora revisa la tabla.

Fuera de alcance por ahora (acordado en la reunión): el dashboard de efectividad de las propuestas ejecutadas; el botón de feedback rápido con comentarios por propuesta y el ajuste del pronóstico de costo con datos reales, ambos para el MVP. Riesgo anotado: un pronóstico de costo muy desalineado puede afectar la confianza; se prueba con los SDL y la calculadora propone un texto que lo presente como estimación.
