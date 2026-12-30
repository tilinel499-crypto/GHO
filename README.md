# Plataforma de trazabilidad GHO

Este proyecto está organizado como un único repositorio general con frontend, backend, base de datos y documentación en la misma raíz.

## Estructura general

- frontend/: aplicación React + TypeScript + Vite
- backend/: servicio Java + Spring Boot
- database/: scripts SQL y diagramas
- docs/: requisitos, historias de usuario y documentación

## Documentación funcional

- [Guía para explicar el proyecto GHO](docs/arquitectura/guia-explicacion-proyecto.md): alcance actual, módulos frontend, estructura de carpetas, flujo de datos y estado del backend.
- [Catálogo funcional empresarial](docs/arquitectura/catalogo-funcional-empresarial.md): capacidades por apartado, estado observado y mejoras recomendadas para cerrar el producto.
- [Diagramas UML de arquitectura y perfiles](docs/arquitectura/diagrama-arquitectura-perfiles.puml): flujo navegador, frontend, API, backend y PostgreSQL; capacidades de los perfiles.
- [Figuras del backend para el apartado 3.6](docs/arquitectura/figuras-backend-3-6.md): seis ilustraciones sobre arquitectura, paquetes Java, solicitud-respuesta, componentes, seguridad y JSON.
- [Fuentes PlantUML de las figuras 3.6.1 a 3.6.5](docs/arquitectura/figuras-backend-3-6.puml): diagramas editables para exportar a PNG o SVG.
- [Integración de componentes y resultados de pruebas](docs/arquitectura/integracion-pruebas.md): recorrido D1/D2, autorización por roles, evidencia automatizada y limitaciones pendientes.
- [Figuras para 3.8 Integración de los componentes](docs/arquitectura/diagramas-integracion-3-8.md): explicación y pies de figuras 3.8.1–3.8.9, con distinción entre diagramas y evidencia manual.
- [Fuentes PlantUML de integración 3.8](docs/arquitectura/diagramas-integracion-3-8.puml): diagramas editables 3.8.1–3.8.8.
- [Diagramas UML de entidades y flujo operativo](docs/arquitectura/diagrama-entidades-flujo-operativo.puml): entidades principales, registro de revisiones e intervenciones técnicas.
- [Arquitectura de datos](.github/modernize/assessment/engines/facts/data-architecture.md): relaciones JPA, persistencia y límites de referencia.
- [Flujos de negocio](.github/modernize/assessment/engines/facts/business-workflows.md): pasos y reglas reales de operación, revisión e intervención.
- [Arquitectura y matriz de permisos](.github/modernize/assessment/engines/facts/architecture-diagram.md): tecnologías, componentes y resumen de autorizaciones.

## Requisitos locales

- Node.js LTS
- Java 25 LTS
- Maven 3.9+
- PostgreSQL
- Git

## Ejecutar frontend

```bash
cd frontend
npm install
npm run dev
```

## Ejecutar backend

```bash
cd backend
mvn clean test
mvn spring-boot:run
```

Por defecto, el backend se conecta a `localhost:5432/gho_pruebas` con el usuario `postgres`. Configura `DB_PASSWORD` en el entorno antes de iniciarlo; si tu base tiene otro nombre o usuario, configura también `DB_URL` o `DB_USERNAME`. No guardes contraseñas en archivos versionados.

Al iniciar sesión, selecciona el perfil que Administración asignó a tu cuenta. El backend lo compara con el rol guardado y rechaza cualquier diferencia; el selector no concede permisos. Solo se ofrecen seis perfiles para cuentas nuevas: Administrador, Coordinador, Técnico, Auxiliar, Jefe y Gerente. Supervisor y Consulta permanecen disponibles únicamente para que las cuentas heredadas puedan iniciar sesión; no se pueden asignar a cuentas nuevas.

## Datos de demostración

Con el backend iniciado y conectado a `gho_pruebas`, puedes agregar ejemplos a las pantallas mediante las API del sistema:

```powershell
.\backend\scripts\seed-demo-data.ps1
```

El script solicita confirmar el nombre de la base y pide el inicio de sesión de un administrador sin mostrar la contraseña. Agrega ejemplos en discos, revisiones, incidencias, órdenes, movimientos, recepciones, solicitudes, proyectos/tareas, reemplazos y comentarios. Los registros usan claves y etiquetas `GHO-DEMO`; volver a ejecutar el script no duplica los ejemplos. No elimina ni modifica registros existentes. La cuenta actual cubre la sección de usuarios; si existe el rol `Tecnico`, ofrece crear opcionalmente una cuenta de demostración y solicita su contraseña de forma segura. No crea roles nuevos. Las fechas futuras de revisión son solo datos demostrativos, no una periodicidad aprobada.

## Evidencias operativas

Los documentos y evidencias se pueden adjuntar a discos, revisiones, incidencias, órdenes, movimientos, reemplazos y recepciones. Se admiten JPG, PNG, WEBP, PDF, XLSX y CSV de hasta 10 MB; se verifican firmas de imagen/PDF, estructura ZIP del XLSX y texto UTF-8 del CSV. Los metadatos se guardan en PostgreSQL y los archivos en `GHO_EVIDENCE_DIRECTORY` (por defecto `gho-evidence` en el directorio personal del proceso Spring Boot). Incluye ese directorio en los respaldos junto con la base de datos. El acceso a los archivos requiere iniciar sesión.

## Búsqueda y operación diaria

El buscador global permite localizar discos por clave o serie y revisar su unidad, terminal, grabador y bahía; también encuentra incidencias y órdenes disponibles en los datos cargados. Al abrir una incidencia o una orden desde los resultados, la lista correspondiente queda filtrada por ese registro. Los accesos rápidos llevan a **Mi trabajo** y **Operación diaria**. La búsqueda no reemplaza los permisos de cada módulo y solo incluye los registros cargados en la sesión.

En **Operación diaria**, Administradores y Supervisores pueden conciliar la asignación inicial de una bandeja que aparece vacía en el sistema. Deben comparar físicamente la etiqueta o serie del disco instalado, seleccionar el disco existente y registrar un motivo; la aplicación no deduce la asignación ni permite reemplazar una asignación registrada. Si la bandeja no está conciliada, no se debe registrar un intercambio hasta solicitar esa verificación. Esta función no sustituye un inventario físico completo ni genera un acta de conciliación.

Al registrar un intercambio, el sistema conserva el estado de ambos discos, autobús, posición D1/D2, chofer, destino del autobús y responsable. También requiere indicar el resguardo físico (almacén, área o estante) del disco que baja; ese dato se guarda en el movimiento y como ubicación actual del disco. Al instalar un disco que estaba en resguardo, su ubicación de resguardo se limpia. Los retiros por movimiento también requieren ubicación; el retiro por ciclo de vida se bloquea si el disco está asignado o no tiene resguardo capturado. Supervisión o Administración puede corregir ubicaciones históricas desde la ficha. La ficha y el expediente de cada disco muestran el historial de intercambios sin confundir el destino del autobús con dónde quedó el disco.

La captura de intercambio señala qué dato falta y lleva al primer campo pendiente, en vez de dejar el botón de guardado desactivado sin explicación. Los discos se eligen del inventario y se muestran clave, serie, marca/modelo, tipo, capacidad y estado antes de guardar. La búsqueda rápida permite registrar un autobús ausente con una clave de hasta 50 caracteres: letras o números al inicio y, después, letras, números, punto, guion, guion bajo o diagonal. El chofer se propone desde el operador actual del autobús; cambiarlo también actualiza ese dato del autobús y queda auditado.

Las altas nuevas de unidades sin terminal seleccionada, las altas rápidas de unidades de Administración o Supervisión y las altas nuevas de discos usan Atlacomulco como terminal predeterminada. Un disco nuevo sin unidad ni grabador inicia como **Disponible** en esa terminal y puede reservarse desde Inventario; estar en Atlacomulco no significa que ya esté instalado en un autobús. Las unidades y discos ya registrados no se reasignan ni se modifican por este ajuste.

En **Mi trabajo**, los filtros rápidos muestran todo, lo vencido o lo que no tiene responsable. La tarjeta **Entrega de turno** permite seleccionar los pendientes de una terminal, agregar una nota breve y guardar quién entrega; la persona que recibe confirma desde su cuenta. Se conservan las entregas recientes y sus pendientes enlazan a la revisión, incidencia u orden correspondiente. Esto no cierra ni cambia automáticamente el estado de esos trabajos y no impone horarios de turno.

El **Corte de actividad** en Reportes permite elegir fechas, terminal, tipo de actividad y responsable para consultar y descargar revisiones, incidencias, órdenes, intercambios técnicos y entregas de turno. La tabla muestra hasta 250 registros y el CSV incluye el conjunto completo de filtros. Los indicadores son conteos de registros; no representan disponibilidad en tiempo real ni productividad calculada.

Para una base PostgreSQL existente, aplica `database/scripts/10_entregas_turno.sql` antes de usar las entregas de turno. El script crea las tablas de entregas y sus pendientes; no cambia ni cierra los trabajos ya registrados.

Para bases PostgreSQL existentes, aplica `database/scripts/12_resguardo_y_trazabilidad_disco.sql` antes de reiniciar el backend actualizado. La migración agrega la ubicación actual de resguardo y la ubicación capturada en cada operación; los intercambios anteriores conservan esa columna vacía porque no se puede deducir dónde quedó físicamente cada disco. Supervisores y Administradores pueden completar ubicaciones históricas desde la ficha del disco.

Para habilitar los perfiles Auxiliar, Coordinador, Jefe y Gerente, aplica `database/scripts/13_perfiles_operativos.sql` en cada base PostgreSQL antes de iniciar la versión nueva. La migración es repetible y no modifica las cuentas existentes; Administración debe asignar una terminal a Técnico, Auxiliar y Coordinador, y asignar las bases que supervisará cada Jefe.

Coordinación puede consultar los datos de su terminal y crear cuentas de Técnico y Auxiliar solo para esa terminal. Jefatura puede crear cuentas de Técnico, Auxiliar, Gerente y Coordinador únicamente para sus terminales activas con región; las cuentas quedan vinculadas al Jefe. Si un Coordinador vinculado a un Jefe crea personal, también queda asociado a ese Jefe. Gerentes creados por Administración sin Jefe conservan el acceso global de solo lectura; un Gerente creado o vinculado a un Jefe queda limitado a su terminal asignada y no recibe permisos globales de Supervisor. Administración crea regiones, asigna cada terminal a una región y puede vincular personal existente con un Jefe; no se deducen regiones ni equipos desde la ubicación o terminal compartida. Auxiliar queda limitado a las tareas operativas básicas de su terminal. Las cuentas heredadas de Supervisor y Consulta conservan su perfil actual, pero ya no están disponibles para altas nuevas.

Para bases PostgreSQL existentes, aplica `database/scripts/16_regiones_y_equipos_jefe.sql` después de las migraciones anteriores y antes de usar la administración regional. La migración agrega las relaciones sin asignar regiones ni jefes automáticamente. Después, Administración debe crear el catálogo regional, asignar una región a cada terminal y vincular explícitamente las cuentas del personal con su Jefe. Las cuentas creadas por un Jefe quedan vinculadas automáticamente a esa cuenta.

Para habilitar traslados interregionales y reintentos QR idempotentes, aplica `database/scripts/17_traslados_interregionales_disco.sql` después de la migración 16 y antes de reiniciar el backend actualizado. Cada terminal de origen y destino debe tener una región asignada. El disco conserva su ubicación hasta que el Coordinador asignado a la terminal destino aprueba la recepción; los rechazos requieren motivo y las decisiones quedan en el historial del disco. La migración agrega la clave única de sincronización para capturas QR; las capturas antiguas no se alteran.

## Mesa de ayuda y autorizaciones

Los empleados autenticados pueden registrar solicitudes de revisión para discos activos desde la mesa de ayuda. Cada solicitud recibe un folio, prioridad y seguimiento, y admite comentarios, menciones y evidencias. Administradores y Supervisores pueden aprobar o rechazar; el rechazo requiere motivo y la aprobación asigna responsable y crea una orden de trabajo relacionada para que el equipo continúe el proceso desde Operaciones. Los cambios de estado quedan en auditoría. Este primer flujo no incluye categorías de compras, materiales o ajustes de inventario. Para bases PostgreSQL existentes, ejecuta `database/scripts/01_schema.sql` para crear la tabla de solicitudes.

## Proyectos y tareas

La sección Proyectos permite crear iniciativas con objetivo, responsable y fechas, y organizar tareas en un tablero Kanban. Las tareas incluyen prioridad, responsable, fecha límite, subtareas y dependencias; el sistema impide completar una tarea con subtareas o prerrequisitos pendientes y evita ciclos de dependencias. Se pueden vincular órdenes de trabajo existentes a tareas y ver su estado dentro del proyecto; finalizar un proyecto requiere completar todas sus tareas. Las operaciones quedan en auditoría. Para bases PostgreSQL existentes, ejecuta `database/scripts/01_schema.sql` para crear las tablas de proyectos, tareas y dependencias.

## Importación, reemplazos y auditoría

- El centro de inventario calcula existencias desde discos serializados y su etapa de ciclo de vida; los discos sin terminal se agrupan como Almacén central. Permite fijar mínimo, máximo y punto de reorden por ubicación, consultar alertas y reservar discos disponibles. Las reservas bloquean asignaciones, transferencias y cambios de estado o etapa desde las rutas de movimientos y fichas hasta liberarse; una fecha vencida se señala, pero no libera el disco automáticamente.
- La pantalla de discos ofrece una plantilla CSV y una previsualización de archivos CSV o Excel `.xlsx` que valida claves, series, columnas asignadas, estados, números y fechas antes de confirmar. Se aceptan hasta 250 filas y 5 MB; los libros con fórmulas se rechazan. La importación admite modo de altas nuevas o modo comparativo: en este último propone altas, cambios por clave y filas sin cambios, y requiere motivo y confirmación; los cambios se aplican de manera atómica y auditada. Los registros ausentes se conservan como discrepancias potenciales. Los encabezados conocidos se asignan automáticamente y el usuario puede corregir el mapeo o ignorar columnas irrelevantes.
- El borrado de discos es lógico: los registros pasan a `/discos/papelera`, se excluyen del inventario y de las asignaciones nuevas, y solo Administradores o Supervisores pueden enviarlos a papelera o restaurarlos. Cada operación exige motivo y queda en auditoría. La aplicación no expone una purga permanente ni elimina registros automáticamente.
- Las fichas conservan versiones antes y después de sus principales cambios. Administradores y Supervisores pueden consultar el historial y restaurar solo datos administrativos (marca, modelo, capacidad, fechas de compra/instalación/garantía, vida útil, proveedor, factura, costo y observaciones); la ubicación, estado, ciclo de vida y movimientos no se revierten.
- El expediente de cada disco reúne revisiones y lecturas SMART, incidencias, órdenes, movimientos, operaciones diarias, auditoría, comentarios visibles y versiones autorizadas. El historial de cada intercambio muestra el estado del disco, autobús, posición, chofer, destino del autobús y, cuando el disco baja, su resguardo físico. Permite consultar por semana ISO o mes calendario y descargar la actividad como PDF o CSV. La gráfica de horas por unidad es una estimación: distribuye la diferencia entre lecturas SMART según el tiempo y las asignaciones registradas; no representa telemetría continua, y los periodos sin historial suficiente se identifican como unidad no determinada. Los comentarios privados se excluyen de la exportación.
- Discos, revisiones, incidencias, órdenes, movimientos, reemplazos y recepciones admiten conversaciones persistentes con respuestas, menciones `@usuario`, notificaciones y archivos adjuntos. Administradores y Supervisores pueden marcar comentarios importantes o privados; las notas privadas y sus adjuntos no son visibles para otros roles. Autor y fecha quedan asociados a cada comentario.
- El **Centro de actividad operativa** reúne operaciones D1/D2, incidencias, órdenes de trabajo, intervenciones, movimientos y recepciones. Las operaciones técnicas completadas y los movimientos históricos no se editan desde esta vista: cada registro puede tener un seguimiento relacionado con clasificación, prioridad, responsable, estado, conversación y evidencia, con cambios auditados. Administradores y Supervisores tienen alcance global; los demás perfiles consultan solo terminales asignadas y los Jefes solo los registros de su equipo. El servidor envía avisos de actualización en tiempo real y la pantalla vuelve a consultar cada 15 segundos como respaldo. Para bases PostgreSQL existentes, aplica `database/scripts/21_seguimientos_operativos.sql` antes de usar el centro.
- El formulario de recepción cambia sus campos según se registre una entrada, devolución o salida. Las entradas requieren verificar serie, condición, documentos y ubicación; las verificaciones pendientes bloquean la finalización. El formulario conserva borradores por cuenta con autoguardado para continuarlos después.
- Los favoritos de discos se sincronizan con la cuenta y se consultan desde la sección Favoritos. Los traslados se persisten en el backend junto con motivo, responsable e historial.
- La pantalla de discos permite combinar búsqueda por texto, estado, terminal, marca, capacidad y periodo de compra, seleccionar hasta 250 discos guardados y preparar una edición masiva de ubicación, estado técnico, responsable, proveedor, factura, vida útil o costo. La vista previa muestra el alcance y exige un motivo antes de confirmar. El backend valida y bloquea los registros en una transacción; las reservas impiden cambios masivos de ubicación/estado y cada campo modificado genera un evento de auditoría. Los retiros definitivos siguen requiriendo el flujo individual de ciclo de vida.
- Los resultados filtrados de discos se pueden copiar al portapapeles o exportar como CSV seleccionando columnas. Las configuraciones con nombre guardan columnas y filtros en preferencias asociadas a la cuenta. Las capturas nuevas incompletas se guardan como borradores; la duplicación reutiliza solo marca, modelo, capacidad y datos de compra, nunca clave, serie, ubicación o estado.
- El inventario semanal se genera automáticamente cada lunes a las 08:00 (hora del centro de México), queda almacenado en la aplicación y se puede descargar como CSV. Administradores y Supervisores también pueden generar el corte de la semana actual manualmente; no se envía por correo.
- Las solicitudes de reemplazo se guardan en PostgreSQL con causa, responsable, etapas, costos y relación entre disco retirado y disco nuevo. El vínculo del disco nuevo se requiere al registrar la etapa Cambio; el flujo no cambia automáticamente el estado operativo de los discos.
- La bitácora consulta eventos operativos del backend con filtros de tipo, usuario y periodo. Conserva el valor anterior y nuevo cuando se registra un cambio de campo; no sustituye los historiales de actividad ni de movimientos.
- Las preferencias del centro de notificaciones se guardan en el navegador actual, no se sincronizan entre dispositivos o cuentas. Los avisos se calculan con datos disponibles en la aplicación; no envían correo ni SMS.
- Al registrar un disco, Gerencia y los Jefes activos de la terminal reciben un aviso persistente que pueden marcar como leído. El centro consulta avisos nuevos cada 30 segundos y muestra un aviso flotante; no usa WebSocket ni requiere que los destinatarios tengan abierta la pantalla del disco.
- El escáner móvil se puede instalar desde el menú del navegador con **Agregar a pantalla principal** o **Instalar app**. El icono GHO Cámara abre `/captura-rapida?camera=1` e inicia la cámara tras cargar el inventario y obtener el permiso del navegador. La vista móvil ocupa la pantalla durante la captura, detecta QR con `BarcodeDetector` y analiza etiquetas con Tesseract.js local; la lectura QR requiere `BarcodeDetector`, mientras que el OCR necesita una cámara disponible y HTTPS o localhost.
- Sin conexión, el registro rápido de discos y la bitácora técnica pueden guardar borradores nuevos en este dispositivo, aislados por cuenta. Solo se conserva la información capturada; no se guardan contraseñas ni se copia el inventario. Al recuperar conexión se intenta sincronizar y los conflictos quedan detenidos para revisión manual. Las capturas que contienen solo un identificador siguen requiriendo validar el inventario antes de registrar.
- Al escanear un disco con dos o más días desde la última revisión, se abre la captura del autobús. Si el usuario responde que no fue atendido, no se guarda operación y el aviso sigue pendiente. Si confirma la atención, se registran número económico, destino, chofer e incidencia opcional; el origen es Atlacomulco y una incidencia queda vinculada al disco con prioridad Media y el usuario autenticado como responsable. La captura atendida quita solo el aviso de seguimiento QR sin cambiar la fecha oficial de última revisión. Los QR se resuelven por ID, clave o serie; las diferencias de espacios y guiones no afectan la coincidencia, pero el disco debe existir en el inventario del servidor.
- Para una base PostgreSQL existente, ejecuta `database/scripts/02_qr_review_attendance.sql` antes de reiniciar el backend; el script solo añade la columna de atención y se puede repetir. Para QR desde un teléfono, configura `VITE_PUBLIC_APP_URL` al compilar con una dirección alcanzable desde la red del dispositivo; en desarrollo local usa HTTPS y confía el certificado en el dispositivo. No uses `localhost` en un QR que se abrirá desde otro equipo. Los QR impresos antes del cambio de formulario deben generarse nuevamente.
- Las políticas SLA por prioridad no tienen tiempos predeterminados y permanecen inactivas hasta que un Administrador capture los objetivos aprobados y las active en **SLA y escalamientos**. El sistema mide respuesta y resolución en incidencias y órdenes, registra cada escalamiento una sola vez por fase y lo muestra a Supervisión y Administración dentro de HDO. Las incidencias críticas crean una orden de trabajo relacionada en la misma transacción; si no existe una política SLA activa, la orden queda sin fecha objetivo automática. Los objetivos SLA individuales existentes de incidencias se conservan como excepción por caso. Una revisión con hallazgos crea una incidencia y una orden de trabajo; su prioridad deriva de las alertas preventivas y no establece vencimiento automático.
- El análisis de incidencias registra por separado síntomas observados, causa sugerida o confirmada y acción correctiva. La causa la documenta el usuario; no es un diagnóstico automático.
- El ciclo de vida separa la etapa operativa del estado técnico del disco. Las transiciones y retiros se registran en la auditoría; un disco asignado primero debe darse de baja por la operación correspondiente y contar con ubicación de resguardo antes del retiro final. Las alertas por permanencia esperan umbrales aprobados por GHO.
- La agenda de revisiones muestra vistas mensual y semanal con filtros por terminal, disco e indicador heurístico; al seleccionar una fecha presenta responsable, datos SMART, última revisión, incidencias abiertas y órdenes activas. Incluye la lista de discos sin fecha objetivo y permite programar o reprogramar con responsable y motivo auditado. Las fechas son objetivos diarios, no horas de cita; la agenda no inventa intervalos y solo muestra el intervalo si ya está registrado.
- El análisis de mantenimiento preventivo usa las lecturas capturadas en HDO y compara las mediciones anterior/nueva de la revisión más reciente. Los umbrales de temperatura, sectores y horas permanecen desactivados hasta que un Administrador registre valores aprobados; SMART crítico y revisiones sin fecha/vencidas se muestran como señales independientes. El análisis es de solo lectura: no corrige activos ni crea órdenes automáticamente, y no recopila telemetría SMART desde los equipos.

## Integridad, auditoría y respaldos

El Centro de integridad analiza inconsistencias conocidas y crea casos revisables; no corrige automáticamente datos existentes. Supervisión o Administración puede asignar cada caso abierto a una cuenta técnica activa y fijar una fecha objetivo; la asignación y las reasignaciones quedan auditadas. Cada técnico ve solo sus casos asignados y puede iniciar la revisión con una nota; la resolución final permanece en manos de Supervisión o Administración y requiere documentar el resultado. La bitácora incorpora IP de origen y agente de usuario para eventos nuevos y permite exportar los eventos filtrados disponibles en la consulta; los eventos previos no reciben estos metadatos de forma retroactiva.

Para una base PostgreSQL existente, aplica `database/scripts/04_integridad_auditoria.sql` antes de usar estos módulos y `database/scripts/11_asignacion_casos_integridad.sql` para habilitar responsable y fecha objetivo. El Centro de respaldos requiere `GHO_BACKUP_DIRECTORY` con acceso de escritura para el proceso backend y `pg_dump`/`pg_restore` instalados en el servidor (o sus rutas configuradas con `GHO_PG_DUMP` y `GHO_PG_RESTORE`). La creación es manual y exclusiva de Administradores; Supervisores pueden consultar y verificar respaldos. La verificación comprueba SHA-256 y estructura del archivo, pero no ejecuta una restauración. Las constancias de restauración solo documentan pruebas ya realizadas por un Administrador en un destino aislado. No se programan respaldos, no se purgan archivos y la carpeta de evidencias debe respaldarse aparte.

Para registrar discos en terminales distintas de Atlacomulco en una base existente, crea primero un respaldo verificable y aplica `database/scripts/14_alcance_nacional_terminal.sql`. La migración elimina la restricción histórica que fijaba la terminal propietaria y completa las relaciones disponibles desde unidades; revisa después los discos que sigan sin terminal asignada.

Para una base PostgreSQL existente, aplica también `database/scripts/05_sla_escalamientos.sql` antes de usar la administración SLA. Define los minutos de respuesta y resolución aprobados por prioridad y activa cada política explícitamente. Supervisores pueden consultar políticas, carga de trabajo e historial; solo Administradores pueden editar políticas. El escaneo corre cada minuto por defecto (`gho.sla.scan-interval-ms` permite cambiar el intervalo), y los avisos se conservan dentro del sistema; no se envían correos ni SMS.

Para una base PostgreSQL existente, aplica `database/scripts/06_mantenimiento_preventivo.sql` antes de configurar umbrales desde **Mantenimiento preventivo**. La política no trae límites predeterminados; solo Administradores pueden guardarlos y activarlos. El panel consulta discos activos y la última revisión registrada; no aplica cambios a la base salvo la edición auditada de la política. Aplica también `database/scripts/07_trazabilidad_revision.sql` para guardar terminal física, relaciones de seguimiento e identificadores idempotentes de revisiones. Los QR nuevos abren la captura técnica; los QR anteriores siguen siendo aceptados por el escáner. Estos scripts no se han aplicado automáticamente a ninguna base existente.

## Proyecto unificado

El repositorio principal queda en:

```text
plataforma-trazabilidad-gho/
├── frontend/
├── backend/
├── database/
├── docs/
├── README.md
└── .gitignore
```

## Siguiente paso

- Incorporar las preferencias guardadas restantes a pantallas ajenas al inventario de discos.

## Identificación múltiple de discos

El escáner conserva el QR actual y permite localizar discos por clave interna, número de serie o etiquetas físicas asociadas. Los identificadores se normalizan para ignorar diferencias de mayúsculas, espacios, puntos, guiones y guiones bajos; cada valor normalizado solo puede pertenecer a un disco. Administradores y Supervisores pueden vincular etiquetas a discos existentes o registrar un disco nuevo con su etiqueta en una sola operación. Los nuevos discos también registran automáticamente su clave interna y número de serie como identificadores.

En una base PostgreSQL existente, aplica `database/scripts/08_identificadores_disco.sql` antes de usar la búsqueda por identificadores. El script crea la tabla y migra las claves y números de serie actuales; si detecta valores normalizados repetidos entre discos, se detiene para evitar una asignación ambigua. El script no se aplica automáticamente.

La opción OCR usa Tesseract.js en el navegador. Las fotos y los cuadros analizados desde la cámara se procesan localmente; el texto reconocido se muestra para que el usuario lo confirme o corrija antes de buscar. Si el disco no existe, la misma vista abre el formulario rápido y permite corregir de nuevo el identificador antes de registrarlo. El primer uso puede requerir descargar los recursos de OCR del navegador.

Desde el teléfono, Administración y Supervisión pueden registrar un identificador nuevo con un formulario breve: fabricante y modelo (con sugerencias tomadas de los discos existentes), número de serie opcional y terminal activa. HDO genera una clave `HDO-` a partir del ID persistente, registra la etiqueta y entrega un QR de acceso a la ficha; el usuario autenticado y la hora quedan en la auditoría. El flujo por lote clasifica identificadores existentes y nuevos, permite completar los datos mínimos de cada nuevo disco y crea solo esos nuevos. Los datos contradictorios no crean discos: quedan en la bandeja de validaciones para Administración/Supervisión.

Para una base PostgreSQL existente, aplica `database/scripts/09_validaciones_identificador_disco.sql` después de `08_identificadores_disco.sql` y antes de usar el registro rápido. La tabla de validaciones se crea vacía; no modifica los discos existentes.
