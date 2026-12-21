# Plan de cierre para alcance nacional

## Estado actual

Completado:

- aislamiento de terminales en cuentas, unidades, discos y operaciones;
- filtrado backend independientemente del frontend;
- bloqueos de acceso cruzado por terminal;
- migración PostgreSQL para relaciones territoriales;
- eliminación del propietario fijo Atlacomulco;
- matriz de pruebas por perfil y terminal;
- pruebas enfocadas de usuarios, terminales, unidades, discos y bandejas.

Pendiente:

- ejecución con PostgreSQL real;
- asignación manual o revisión de datos históricos sin terminal;
- pruebas manuales con usuarios reales;
- aceptación por perfil y terminal;
- revisión de datos visibles por perfil;
- respaldo y restauración reales.

## Aplicar migración

1. Crear una copia o respaldo de PostgreSQL.
2. Aplicar los scripts existentes en orden hasta `13_perfiles_operativos.sql`.
3. Aplicar `14_alcance_nacional_terminal.sql`.
4. Revisar cuentas, unidades y discos cuyo `terminal_id` o `terminal_actual_id` siga siendo nulo.
5. Asignar terminales mediante la interfaz o una operación administrativa aprobada.
6. Ejecutar nuevamente las comprobaciones de integridad.

## Criterios de aceptación

- una cuenta sin terminal no puede consultar ni operar activos territoriales;
- una cuenta solo consulta su terminal;
- un Administrador puede consultar todas las terminales;
- un Coordinador solo administra cuentas Técnico/Auxiliar de su terminal;
- ningún perfil territorial puede mover o crear activos en otra terminal;
- `/api/discos/ubicaciones` devuelve solo datos territoriales autorizados;
- las pruebas reales reproducen el mismo resultado en PostgreSQL;
- los datos históricos quedan asignados o quedan marcados para revisión.
