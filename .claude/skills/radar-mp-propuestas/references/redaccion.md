# Redacción de propuestas y datos personales

El SDL lee la propuesta en el portal y en el correo «Mira lo nuevo que hay en tu cliente». Tiene que entenderla sin abrir el informe. Tono de `proto/02-diseno.md`, sección 5: español neutro, directo, con tildes y sin emojis.

## `text`: la acción

- Empieza con un verbo en infinitivo: «Actualizar», «Ampliar», «Reemplazar», «Renovar», «Configurar», «Documentar».
- Una sola acción y una sola oración, de hasta unos 200 caracteres, terminada en punto.
- Nombra el componente por su función, no por su nombre de equipo: «los servidores de base de datos», «el arreglo de discos principal», «el portal de clientes».
- Sin números de ticket ni referencias de informe: esos van en `sources`.

Bien: «Ampliar el espacio del volumen de registros del servidor de aplicaciones.»
Mal: «Según el MP de septiembre, revisar SRVAPP01 (10.1.2.3) como pidió Juan.»

## `risk`: qué pasa si no se actúa

- Empieza exactamente con «Si no se actúa, » (con tilde, coma y espacio) y sigue en minúscula.
- Una consecuencia concreta para el servicio del cliente, de hasta unos 200 caracteres, terminada en punto.
- Si hay evidencia, la usa: «como en los dos incidentes de octubre», «el disco llegará al límite antes del próximo preventivo».
- Sin alarmismo ni montos inventados.

Bien: «Si no se actúa, el volumen se llenará de nuevo y el servicio se detendrá como en los dos incidentes previos.»

## Datos personales y confidenciales (PA-09)

Las propuestas, las notas de hallazgos y el archivo de análisis **no llevan**:

- nombres de personas (contactos del cliente, ingenieros, usuarios, firmantes del informe);
- correos, teléfonos, usuarios de dominio o de sistema, números de empleado;
- direcciones IP, nombres de equipos (hostnames), números de serie, contraseñas o fragmentos de configuración.

Si la fuente identifica a una persona, se habla del rol: «el contacto del cliente», «el equipo de soporte». El nombre del cliente tampoco va en `text` ni en `risk`: la propuesta ya está asociada a su cliente.

`radar-mp-sesion` revisa estos patrones antes de validar, pero la revisión automática no detecta todos los nombres: la responsabilidad es de quien redacta.

## Lista de verificación por propuesta

- [ ] `text` empieza con verbo en infinitivo y es una sola acción.
- [ ] `risk` empieza con «Si no se actúa, ».
- [ ] `priority` y `priorityReason` salen de `criterio.md`.
- [ ] Cada fuente de `sources` se leyó y respalda la propuesta.
- [ ] Sin nombres, correos, teléfonos, usuarios, IP, hostnames ni números de serie.
- [ ] Español con tildes, sin emojis, sin siglas sin explicar que el SDL no use a diario.
