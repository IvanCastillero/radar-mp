# Informe de mantenimiento preventivo

Cliente: Cliente Alfa
País: Panamá
Fecha: 2026-10-20
Ingeniero responsable: Ing. Laura Inventada (laura.inventada@ejemplo.test)

## Resumen
Se atendieron dos incidentes de servicio detenido desde la visita anterior.

## Hallazgos
1. Los servidores de base de datos continúan con Windows Server 2012 R2, sin soporte. El reinicio inesperado de septiembre se relaciona con un controlador sin actualizaciones para esa versión.
2. El volumen de registros del servidor de aplicaciones está al 91% después de una limpieza manual.
3. Los respaldos nocturnos de la base de datos fallaron 5 de las últimas 31 noches.
4. El firmware de los switches de núcleo sigue dos versiones atrás.
5. El certificado digital del portal de clientes vence el 2026-12-20.

## Recomendaciones
- Actualizar el sistema operativo de los servidores de base de datos a una versión con soporte.
- Ampliar el volumen de registros y activar la rotación automática.
- Corregir la configuración de los respaldos nocturnos y verificar una restauración.
- Actualizar el firmware de los switches de núcleo.
- Renovar el certificado del portal de clientes antes del vencimiento.
- Documentar el procedimiento de reinicio ordenado de la plataforma.

## Observaciones
Los equipos se encuentran físicamente en buen estado.
