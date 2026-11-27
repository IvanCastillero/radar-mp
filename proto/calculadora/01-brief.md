# Brief del prototipo: radar-mp-calculadora-costo

> **Unido al portal (2026-11-12).** Este documento era de la carpeta aparte `Radar MP Calculadora`. Desde el 2026-11-12 la calculadora es la feature F02 del prototipo Radar MP: un solo sitio (`http://localhost:5173/main/radar-mp`, pestaña «Costo de no actuar»), una sola especificación (`proto/03-spec.md`, sección 9) y una sola matriz (`proto/test-matrix.md`). Los identificadores llevan una C (D-C01, CA-C01, PA-C01, Q-C01, HU-C01) y el supuesto es ASM-02, para no chocar con los del portal. Donde dice «copia», «esta carpeta» o el puerto 5174, hoy aplica el portal en el 5173.

Versión 1 (2026-11-12). Alcance de referencia: `../Radar MP/proto/calculadora/00-alcance.md`, aprobado el 2026-11-12.

Este proyecto vive aparte del portal v2 (carpeta `Radar MP`) para que las compuertas de gbm-proto lean su propia spec y su propia aprobación (antes PA-C06).

## 1. Ficha

| Campo | Valor |
|---|---|
| Nombre | `radar-mp-calculadora-costo` |
| Fecha | 2026-11-12 |
| Carril | Hub: sitio en React 16 con antd 3.26 (Ant Design), sin API, con datos simulados |
| Responsable | Iván Castillero, Innovation Studio |
| Relación con el v2 | Es un prototipo nuevo, en su propia carpeta de proyecto (`Radar MP Calculadora`). Se construye sobre una **copia** del portal v2 en `prototipo/web/` de esta carpeta. El v2 (`../Radar MP/prototipo/web/`, `../Radar MP/proto/01..04`) no se modifica. |

## 2. Desviación declarada

Este prototipo omite el PDD (Product Design Document, documento de diseño del producto) firmado que exige la sección 2 de la guía de GBM Digital. **La aprueba Iván Castillero el 2026-11-12.**

El prototipo no se promueve a QA (Quality Assurance, aseguramiento de calidad) ni a producción. Si se valida, un MVP (Minimum Viable Product, producto mínimo viable) posterior retoma la cadena completa: PDD, HU (historias de usuario), SDD (Spec-Driven Development, especificación técnica), modelado de amenazas y matriz de pruebas.

**Desviación de manejo de archivos (sección 9.13 de la guía):** `session.json` y los CSV exportados quedan sin cifrar, solo en el equipo de quien facilita y fuera de git, y se borran al cerrar las sesiones (Q-C02 de la spec). **La aprueba Iván Castillero el 2026-11-12.** El MVP los guarda cifrados.

## 3. Supuesto ASM-02

> **Creemos que** si el SDL (Service Delivery Lead, líder de entrega de servicio) ve, junto a cada propuesta de prioridad alta, el rango del costo de no actuar frente al costo de actuar, lo va a considerar creíble y lo usaría en la conversación con el cliente.
>
> **Lo sabremos cuando**, en sesiones con el SDL sobre sus propuestas de prioridad alta, califique el rango como «creíble y lo usaría» en **6 o más de cada 10**.

- **Señal de éxito:** 6 o más de cada 10 propuestas altas calificadas «creíble y lo usaría».
- **Señal de refutación:** menos de 4 de cada 10. También refuta que el SDL diga que el rango solo le serviría con cifras reales de su cliente, porque eso pide primero calibrar los supuestos (fases 2 y 3 de `00-alcance.md`), no una pantalla.
- **Zona gris (4 o 5 de cada 10):** se revisan los ajustes que hizo el SDL para saber qué supuestos no le parecen creíbles.

## 4. Situación actual y propuesta

**AS-IS (situación actual):** cada mes el SDL prepara a mano la información de mantenimiento preventivo para el encargado de cuenta (12 clientes Value en Panamá, cerca de 1 hora al mes por cliente). Los roles comerciales y de preventa la piden unas 25 veces al mes. En el portal v2, cada propuesta trae prioridad y una frase de riesgo («Si no se actúa, ...»), pero no dice cuánto cuesta no actuar. La fuga estimada de oportunidades, de 105,000 a 400,000 USD (dólares estadounidenses) al año, no tiene método de cálculo documentado.

**TO-BE (situación propuesta):** en una pestaña nueva, el SDL ve para cada propuesta un rango del costo de no actuar (costo para el cliente y costo para GBM) frente al costo de actuar. Los valores salen de una tabla de supuestos por categoría. El SDL puede ajustarlos para una propuesta y califica si el rango le parece creíble.

```mermaid
flowchart LR
  A[session.json<br/>propuestas con categoría] --> C[Calculadora]
  B[Tabla de supuestos<br/>por categoría, provisional] --> C
  C --> D[Rango: costo de no actuar<br/>vs. costo de actuar]
  D --> E{SDL}
  E -->|Ajusta supuestos| C
  E -->|Califica: creíble y lo usaría,<br/>creíble sin uso, no creíble| F[Resumen exportable<br/>señal de ASM-02]
```

## 5. Alcance

**F01. Costo de no actuar por propuesta.**

Modelo (de `00-alcance.md`, sección 3), con un horizonte de 12 meses:

```text
Costo de no actuar = P(evento) × (horas de caída × costo por hora del cliente
                                  + horas fuera de horario × tarifa interna de GBM
                                  + otros costos directos)
Costo de actuar    = horas de ejecución × tarifa + equipo o licencia
```

Cada valor tiene un mínimo y un máximo. El rango bajo usa todos los mínimos y el rango alto, todos los máximos.

### HU-C01 [Frontend] Ver el costo de no actuar de una propuesta

Yo como SDL / Quiero ver, en cada propuesta del cliente, el rango del costo de no actuar frente al costo de actuar / Para decidir con un argumento en dinero qué propuestas llevo al cliente.

Criterios de aceptación:
1. La pestaña muestra, por cada propuesta del cliente elegido, el costo de no actuar (bajo y alto), separado en costo para el cliente y costo para GBM, y el costo de actuar (bajo y alto).
2. Con los mismos datos de entrada, el resultado es igual al de la fórmula al dólar. Lo verifican pruebas unitarias con al menos un caso por categoría.
3. Cada valor indica de dónde sale: la categoría de la propuesta y la marca «provisional» de la tabla de supuestos.
4. Si falta el costo por hora del cliente, se muestra solo el costo para GBM con el aviso «Falta el costo por hora del cliente», sin inventar ese valor.

### HU-C02 [Frontend] Ajustar los supuestos de una propuesta

Yo como SDL / Quiero ajustar los supuestos de una propuesta / Para que el rango refleje lo que sé de ese cliente.

Criterios de aceptación:
1. El SDL puede cambiar el mínimo y el máximo de cada supuesto de una propuesta, y el rango se recalcula en menos de 1 segundo.
2. Los valores no válidos (negativos, un mínimo mayor que el máximo, una probabilidad fuera de 0 a 100%) se rechazan con un mensaje en la misma pantalla.
3. Un valor ajustado se distingue del valor de la tabla, y se puede volver al valor original.
4. Los ajustes duran solo la sesión y aparecen en el resumen exportado.

### HU-C03 [Frontend] Calificar si el rango es creíble

Yo como SDL / Quiero calificar si el rango de cada propuesta es creíble / Para que el equipo sepa si la calculadora sirve antes de invertir en datos reales.

Criterios de aceptación:
1. Cada propuesta se califica como «Creíble y lo usaría», «Creíble, pero no lo usaría» o «No creíble». Las dos últimas piden un motivo de 10 caracteres o más.
2. El resumen muestra, por cliente y en total, cuántas propuestas altas se calificaron y el porcentaje de «Creíble y lo usaría» (señal de ASM-02).
3. El resumen se exporta con las calificaciones, los motivos y los ajustes de HU-C02.

## 6. Qué se simula

- **Tabla de supuestos:** valores ficticios por categoría del criterio provisional, marcados «provisional». No son cifras de GBM ni de clientes.
- **Categoría de cada propuesta:** viene en el `session.json` de prueba (campo nuevo de la copia). Mientras no exista en los skills, se asigna a mano en los datos de prueba (PA-C04).
- **Clientes y propuestas:** los datos ficticios del v2 (`../Radar MP/generacion/ejemplo/`), sin nombres reales.
- **Costo por hora del cliente:** ficticio, y algunos clientes de prueba no lo tienen, para cubrir el criterio 4 de HU-C01.
- **Persistencia:** solo durante la sesión, con exportación al final, igual que en el v2.
- **Autenticación y roles:** un solo rol (SDL) con usuario de prueba.

## 7. Fuera de alcance

- Mostrar el costo al cliente (portal V2) y el agente en Teams (V3).
- Cambiar el criterio de prioridad o el orden de la lista (PA-05 de F01).
- Simulación Monte Carlo y curvas de pérdida.
- Datos reales de Control Desk o de clientes, y la calibración de los supuestos (fases 2 y 3 de `00-alcance.md`).
- Que los skills de Claude asignen la categoría automáticamente (se trabaja en la sesión de skills).
- Cambios al portal v2 en `../Radar MP/prototipo/web/`.

## 8. Datos

| Campo | Valor |
|---|---|
| Clasificación PG-SDI-024 | **GBM Sensitivo** (fijada por Iván Castillero el 2026-11-12, hallazgo C-H01 del cierre): infraestructura, hallazgos y propuestas de clientes, además de costos y tarifas. La sección 9.11 de la guía ubica ahí los montos y la información de clientes; GBM Confidencial queda para salud, finanzas personales, salarios, credenciales y secretos. Seguridad debe confirmarla (Q-C01 de la spec). |
| Datos personales en el prototipo | **No**, con datos de prueba ficticios. |
| Envío a servicios de IA | **No** desde el prototipo. La calculadora es determinista y no llama a ningún modelo. |

## 9. Puntos abiertos

| ID | Punto | Responsable |
|---|---|---|
| PA-C01 | Quién aprueba los valores de la tabla de supuestos. Se propone hacerlo junto con PA-05 de F01 (antes CA-C02). | Álvaro Baudrit, Roberto Chiclote |
| PA-C02 | Tarifa interna de horas fuera de horario y moneda de cálculo (antes CA-C03). | Roberto Chiclote |
| PA-C03 | Clasificación del costo por hora del cliente y dónde se guarda (antes CA-C04). | Iván Castillero, con Seguridad |
| PA-C04 | Agregar el campo de categoría al `session.json` y a los skills de propuestas. | Sesión de skills de Radar MP |
| PA-C05 | Si Control Desk permite relacionar un hallazgo con un incidente posterior (antes CA-C05). | No declarado |
| PA-C06 | **Resuelto el 2026-11-12:** la calculadora vive en su propia carpeta de proyecto (`Radar MP Calculadora`) con su propio `proto/`, así que las compuertas de gbm-proto leen su spec y su aprobación, no las del v2. | Iván Castillero |
