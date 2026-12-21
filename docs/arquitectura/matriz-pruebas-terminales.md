# Matriz de pruebas por terminal y perfil

| Prueba | Administrador | Coordinador | Supervisor | Técnico | Auxiliar | Consulta |
|---|---|---|---|---|---|---|
| Iniciar sesión | Sí | Sí | Sí | Sí | Sí | Sí |
| Crear terminal | Sí | No | No | No | No | No |
| Crear cuenta | Sí | Solo Técnico/Auxiliar de su terminal | No | No | No | No |
| Asignar cuenta a terminal | Sí | No | No | No | No | No |
| Consultar unidades propias | Sí, todas | Sí, propia | Sí, propia | Sí, propia | Sí, propia | Sí, propia |
| Consultar unidades ajenas | Sí | No | No | No | No | No |
| Consultar discos propios | Sí, todos | Sí, propios | Sí, propios | Sí, propios | Sí, propios | Sí, propios |
| Consultar discos ajenos | Sí | No | No | No | No | No |
| Consultar operación diaria propia | Sí, todas | Sí, propia | Sí, propia | Sí, propia | Sí, propia | Sí, propia |
| Consultar operación diaria ajena | Sí | No | No | No | No | No |
| Crear unidad propia | Sí | No | Sí | No | No | No |
| Crear unidad ajena | Sí | No | No | No | No | No |
| Crear disco propio | Sí | No | Sí | Sí | No | No |
| Crear disco ajeno | No | No | No | No | No | No |
| Crear operación propia | Sí | Sí | Sí | Sí | Sí | No |
| Crear operación ajena | No | No | No | No | No | No |

## Datos mínimos visibles en la consulta territorial

Las respuestas de `/api/discos/ubicaciones` deben limitarse a:

- identificador y clave del disco;
- nombre de terminal;
- clave y nombre de unidad;
- ubicación/resguardo;
- chofer responsable.

## Evidencia requerida

Para cada fila se debe registrar:

- terminal A;
- terminal B;
- usuario y perfil;
- resultado esperado;
- resultado obtenido;
- HTTP obtenido;
- fecha;
- captura o reporte automático;
- observación.
