# Radar MP

Prototipo de Innovation Studio (GBM) para mantenimiento preventivo (MP). Un portal muestra al SDL (Service Delivery Lead, líder de entrega de servicio) propuestas priorizadas por cliente y el costo de no actuar. El objetivo es validar dos supuestos con 5 SDL antes de decidir un MVP (Minimum Viable Product, producto mínimo viable).

Es un prototipo: no se promueve a QA (aseguramiento de calidad) ni a producción. Uso interno de GBM.

## Antes de empezar

1. Leer `proto/00-seguimiento.md`: estado, bloqueos, decisiones y regla de edición vigente.
2. Si vas a cumplir un rol (gestora, plataforma, calculadora, datos, validación), buscarlo en `proto/sesiones.md` y seguir su prompt.
3. Para código o documentación técnica, aplicar la guía `~/.claude/guias/gbm-digital-desarrollo.txt`, solo en las secciones que correspondan (ver «Guía de GBM Digital» más abajo).

## Dónde está cada cosa

| Ruta | Qué contiene |
|---|---|
| `proto/` | Documentos del prototipo (plugin gbm-proto): brief, diseño, spec, matriz de pruebas, cierre, seguimiento, sesiones y encargos. `aprobacion.json` lo genera solo una persona con `aprobar.py`. |
| `prototipo/web/` | Portal: React 16, antd 3.26, React Router 5, Vite 5 y Vitest. |
| `prototipo/extractor/` | Versión 1, retirada (ver `RETIRADO.md`). No se modifica. |
| `generacion/` | Corridas de generación de propuestas. Tiene su propio `CLAUDE.md`; en git solo entra `generacion/ejemplo/` (ficticio). |
| `.claude/skills/` | Skills del proyecto: `radar-mp-propuestas` y `radar-mp-sesion`. |
| `contexto/`, `minutas/`, `Copia de GBM…/`, `*.vtt`, `*.pdf` | Material interno o con personas reales. Fuera de git; no se copia a código, commits ni documentos públicos. |

## Comandos

- Servidor de desarrollo: `npm --prefix prototipo/web run dev` (puerto 5173; en la app, preview `radar-mp-web`).
- Pruebas: `npm --prefix prototipo/web run test:ci`.
- Build: `npm --prefix prototipo/web run build`.
- Verificador de estándares del plugin: `python3 <scripts de gbm-proto>/verify.py [rutas]`.

## Flujo de trabajo

- **Plugin gbm-proto:** inicio → diseño → spec → construir → cierre. Cualquier cambio a `proto/03-spec.md` o `proto/test-matrix.md` exige una nueva aprobación de Iván con `aprobar.py` en su terminal. Claude no ejecuta `aprobar.py` ni edita `aprobacion.json`.
- **Construir guiado por pruebas:** primero la prueba de la matriz, luego el código; al terminar, `test:ci` en verde y `verify.py` sin hallazgos.
- **Ramas:** cada sesión que edita código trabaja en su propia rama `<tipo>/<descripcion-corta>` (en español, kebab-case, sin tildes; por ejemplo `feat/calculadora-5-4`) y en su worktree. A `main` se integra solo con permiso de Iván.
- **Un solo editor por archivo:** si una sesión trabaja directamente en la carpeta, respetar el turno de edición de `prototipo/web/` anotado en el seguimiento.
- **Frontera con la calculadora:** la lógica de costo de la pestaña «Propuestas y costo» es de la sesión de calculadora. Otras sesiones anotan el cambio en lugar de hacerlo.

## Datos

- En el código, las pruebas y el portal, solo datos **ficticios**. Nunca nombres de clientes, personas, correos, IP, equipos ni números de serie reales.
- Los `session.json` del portal están fuera de git salvo los conjuntos ficticios (ver `prototipo/.gitignore`).
- Procesar documentos reales requiere el permiso de Seguridad (PA-08) y un «sí» explícito en el chat.

## Convenciones

- Identificadores en inglés. Textos de interfaz, comentarios, commits y PR en español con tildes y sin emojis. Definir cada sigla la primera vez.
- Commits: `<tipo>(<alcance opcional>): <descripción>`, en infinitivo, minúsculas y sin punto final (guía, sección 11.2).
- Sin secretos ni archivos `.env` en el repositorio.

## Guía de GBM Digital

El prototipo usa el stack del Website del Hub, así que aplican las secciones 0, 3, 5, 7, 8, 9, 10 y 11.2. No aplican la 4 ni la 6 (no hay API del Hub ni MySQL), ni la 14 (RPA).

Desviaciones conocidas, a declarar en el SDD si el proyecto pasa a MVP:
- El repositorio está en GitHub (privado), con rama `main`. La guía pide Azure DevOps y su flujo de ramas.
- Las ramas de trabajo se nombran en español; la guía (sección 11.1) las pide en inglés. Decisión de Iván del 2026-11-30.
- El backend mínimo de la versión 5 (AWS Lambda con DynamoDB en el sandbox) no está cubierto por la guía.

## Permisos

Pedir un «sí» explícito antes de borrar o sobrescribir, instalar dependencias, hacer commit, push o PR, desplegar, publicar o enviar algo fuera del equipo.
