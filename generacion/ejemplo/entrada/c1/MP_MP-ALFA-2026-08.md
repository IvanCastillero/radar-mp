# Informe de mantenimiento preventivo

Cliente: Cliente Alfa
País: Panamá
Fecha: 2026-08-18
Ingeniero responsable: Ing. Carlos Ficticio

## Resumen
Plataforma estable. Se instaló el parche de seguridad pendiente en los servidores web (SR-000901 en curso).

## Hallazgos
1. Los servidores de base de datos siguen con Windows Server 2012 R2, sin soporte.
2. El volumen de registros del servidor de aplicaciones subió al 86%. No hay rotación automática de registros.
3. Los respaldos nocturnos de la base de datos fallaron 3 de las últimas 30 noches por tiempo de espera.
4. El firmware de los switches de núcleo sigue sin actualizarse.

## Recomendaciones
- Actualizar el sistema operativo de los servidores de base de datos.
- Configurar la rotación de registros y ampliar el volumen.
- Revisar la ventana y la configuración de los respaldos nocturnos.
- Actualizar el firmware de los switches de núcleo.
- Documentar el procedimiento de reinicio ordenado de la plataforma.
