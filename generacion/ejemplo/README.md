# Corrida de ejemplo (datos ficticios)

Todo en esta carpeta es inventado: clientes, personas, correos, tickets y hallazgos. Sirve para probar los skills `radar-mp-propuestas` y `radar-mp-sesion` sin datos reales.

- `entrada/`: tres clientes ficticios con informes de preventivo de varios meses y bitácoras de IN y SR. Los informes y bitácoras incluyen nombres y correos ficticios a propósito, para comprobar que no pasan a las propuestas.
- `anterior/session.json`: sesión anterior ficticia, solo con propuestas de Cliente Alfa, para probar `isNew`.
- `trabajo/`: inventario, notas de hallazgos, análisis por cliente y lista de nombres.
- `salida/session.json`: resultado validado.

Para regenerar la salida:

```bash
node .claude/skills/radar-mp-sesion/scripts/armar-sesion.mjs --corrida generacion/ejemplo --anterior generacion/ejemplo/anterior/session.json --nombres generacion/ejemplo/trabajo/nombres.txt --fecha 2026-11-12T15:00:00.000Z
```

Las corridas con datos reales van en otra carpeta de `generacion/` y se borran al cerrar las sesiones.
