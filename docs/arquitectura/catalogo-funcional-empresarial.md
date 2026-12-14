# Catálogo funcional empresarial de GHO

- **Versión:** 1.0
- **Fecha de revisión:** 8 de diciembre de 2026
**Propósito:** describir las capacidades del producto, distinguir lo que ya está presente en el código de las mejoras recomendadas y servir como base para priorizar el cierre funcional de la plataforma.

## 1. Criterio de lectura

Este catálogo es un inventario de producto, no una certificación de producción. Que una pantalla o endpoint exista no garantiza que el esquema de la base de datos del entorno esté actualizado, que todas las terminales lo utilicen o que el flujo completo se haya validado con usuarios reales.

| Estado | Significado |
|---|---|
| **Integrado** | La pantalla consume servicios del backend para el flujo descrito. Requiere validar configuración y operación en el entorno destino. |
| **Parcial** | Hay una capacidad funcional, pero su alcance, integración, cobertura de datos o flujo de cierre todavía es limitado. |
| **Demostración** | Hay una experiencia visible o cálculos locales, pero no debe tratarse como registro empresarial persistente. |
| **Propuesto** | Es una mejora recomendada; no se afirma que esté implementada. |

Las capacidades señaladas como existentes se basan en el código y documentación revisados. Los cálculos de riesgo, confiabilidad y prioridad son reglas o estimaciones explicables, no predicciones certificadas ni telemetría de los equipos.

## 2. Propósito y alcance empresarial

GHO organiza la operación de activos de videovigilancia y almacenamiento por terminal. Busca mantener un ciclo controlado desde la identificación del activo hasta su revisión, atención de incidencias, movimiento, reemplazo y consulta de evidencia.

Los perfiles operativos incluyen Administrador, Coordinador, Técnico, Auxiliar, Jefe y Gerente; las cuentas existentes también pueden conservar Supervisor o Consulta. En el inicio de sesión, el perfil seleccionado se compara con el rol guardado en la cuenta: no concede permisos. El acceso efectivo depende de las reglas del backend y, para los perfiles de alcance local, de la terminal asociada. La interfaz puede facilitar la navegación, pero no sustituye la autorización del servidor.

El objetivo de cierre no es añadir funciones indiscriminadamente: cada flujo crítico debe tener responsable, estado, fechas, evidencia cuando aplique, historial auditable y una forma verificable de concluirlo.

## 3. Catálogo por áreas

### 3.1 Acceso, navegación y experiencia de trabajo

| Apartado | Capacidades presentes | Madurez y cierre recomendado |
|---|---|---|
| Bienvenida e inicio de sesión | Acceso a la plataforma, autenticación por sesión, selección del perfil asignado y validación del perfil contra la cuenta en el backend; consulta del usuario actual y cierre de sesión. | **Integrado.** La selección no otorga permisos. Validar políticas de sesión, recuperación de acceso y operación bajo perfiles reales antes del despliegue. |
| Navegación principal | Acceso agrupado a Control y reportes, Operación, Activos y Administración; búsqueda de apartados en el menú y diseño adaptable. | **Parcial.** Mantener menús coherentes con permisos efectivos y documentar rutas que todavía sean de demostración. |
| Usuarios | Administración crea cuentas y asigna perfil y terminal; Coordinación puede crear Técnicos y Auxiliares para su propia terminal. | **Integrado con límites de alcance.** Completar controles administrativos aprobados, como baja con transferencia de pendientes y revisión periódica de cuentas. |
| Roles y permisos | Perfiles disponibles y controles de acceso aplicados en el backend; el perfil de login se valida contra el rol de la cuenta. | **Parcial.** La vista de roles es de referencia; no equivale a un administrador dinámico de permisos. Formalizar una matriz de acceso por entidad, acción y alcance territorial. |
| Preferencias | Algunas preferencias se guardan por usuario; otras, como las del centro de notificaciones, son locales al navegador. | **Parcial.** Unificar alcance y sincronización; indicar claramente qué configuración se comparte entre dispositivos. |

### 3.2 Control, inteligencia y reportes

| Apartado | Capacidades presentes | Madurez y cierre recomendado |
|---|---|---|
| Dashboard / Centro de operaciones | Indicadores de discos activos, incidencias abiertas, revisiones vencidas y órdenes activas; urgencias, actividad reciente y accesos rápidos. Consume datos del servidor y muestra su estado de conexión. | **Integrado.** Incorporar filtros consistentes por terminal, técnico, unidad y periodo; permitir abrir los registros que componen cada indicador y guardar vistas personales autorizadas. |
| Control corporativo | Resumen de activos, incidencias, revisiones, costos de reemplazo, comparación mensual y métricas por región; incluye proveedores y referencias documentales. | **Demostración parcial.** Algunos registros de proveedores y documentos viven en el estado local y el archivo puede ser solo una referencia. Conectar esos datos al backend antes de usar sus cifras para decisiones ejecutivas. |
| Inteligencia operativa | Indicadores derivados del servidor para recurrencia, tiempos registrados, cumplimiento de revisiones, carga por terminal y activos de riesgo. Incluye clasificación asistida por reglas explicables. | **Integrado con límites.** Mostrar fuente, periodo, volumen y fórmula de cada indicador. La clasificación y el riesgo orientan la revisión; no diagnostican ni predicen fallas. |
| Integridad de datos | Análisis de inconsistencias, casos con severidad y estado, inicio de revisión, resolución documentada y control de recurrencias. Las reglas cubren identificadores, asignaciones y relaciones operativas conocidas. | **Integrado, asignación parcial.** Añadir responsable, fecha objetivo, comentarios de seguimiento, evidencia de corrección y validación posterior. El análisis actual no corrige automáticamente los activos. |
| Reportes operativos | Corte de actividad por fechas con filtros de terminal, tipo de actividad y responsable; integra revisiones, incidencias, órdenes, intercambios técnicos y entregas de turno desde el backend. Muestra detalle navegable y exporta el resultado filtrado a CSV. | **Integrado para consulta diaria y por periodo.** La tabla limita la vista a 250 filas y el CSV incluye todo el conjunto filtrado. No calcula disponibilidad del servicio ni métricas de productividad. |
| Reportes ejecutivos | Indicadores de inventario y actividad cargados desde servicios del backend, filtros por periodo/terminal y exportación CSV. | **Integrado parcialmente.** Validar fórmulas, cobertura histórica y costos capturados antes de usar cifras como indicadores corporativos oficiales; los resultados dependen de la calidad de los registros existentes. |
| Reportes técnicos | Expediente de revisión con responsable, mediciones anteriores y nuevas, observaciones, seguimiento relacionado, evidencia y salida imprimible o PDF. | **Integrado.** Añadir selección explícita de dos revisiones para comparativa, tendencias por disco y filtros combinables. |
| Inventario semanal | Generación automática semanal, consulta histórica, generación manual del periodo actual y descarga de CSV. También permite descargar operaciones semanales. | **Integrado.** Incorporar acta de conciliación y captura de diferencias solo cuando se apruebe el procedimiento de inventario físico. |
| Exportaciones | CSV y opciones de impresión; algunas vistas de inventario permiten seleccionar columnas y conservar configuraciones de consulta. | **Parcial.** Extender vistas guardadas a reportes permitidos y ofrecer exportaciones comparativas. La programación y distribución automática de reportes aún requiere definiciones y canal autorizado. |

### 3.3 Operación y mantenimiento

| Apartado | Capacidades presentes | Madurez y cierre recomendado |
|---|---|---|
| Mi trabajo / Campo | Consolida revisiones próximas, incidencias abiertas y órdenes no finalizadas; agrega filtros rápidos de vencidas y sin responsable, filtros por prioridad/terminal/fecha/texto y acciones de seguimiento con motivo. Permite generar una entrega de turno con pendientes seleccionados, nota breve y confirmación de recepción. | **Integrado para traspaso básico.** No modela horarios o calendarios de turno; el siguiente responsable confirma desde su cuenta. |
| Operación diaria técnica | Captura el intercambio de discos D1/D2 por unidad, conserva el estado de ambos, chofer, destino del autobús, observación y responsable, y requiere capturar el resguardo físico del disco que baja. La captura muestra validaciones por campo, presenta datos del inventario para confirmar ambos discos y permite registrar un autobús ausente con clave validada. La ficha y expediente del disco muestran su historial; instalarlo limpia su resguardo actual. Los retiros por movimiento también registran resguardo; el retiro por ciclo de vida exige que el disco esté desasignado y tenga ubicación capturada. | **Integrado.** Los intercambios anteriores a la captura de resguardo conservan ese dato vacío hasta verificar físicamente el disco. No duplicar aquí el flujo general de movimientos de inventario. |
| Intervenciones técnicas | Registra actividad, unidad, bandeja, discos retirado e instalado, motivo, estado, resultado, fechas y comentarios; maneja una cola local para sincronizar intervenciones pendientes. También incluye captura de metadatos de grabación e incidencias relacionadas. | **Integrado con contingencia local.** Hacer visible el estado de cada elemento en cola y su resultado de sincronización; definir recuperación segura ante errores persistentes. |
| Solicitudes y aprobaciones | Solicitudes de revisión de discos activos con folio, prioridad, seguimiento, comentarios y evidencias; Administración o Supervisión puede aprobar o rechazar; la aprobación crea una orden relacionada. | **Integrado con alcance acotado.** El flujo vigente cubre solicitudes de revisión, no compras, materiales ni cualquier movimiento. Agregar nuevas categorías solo con responsables y reglas de autorización acordados. |
| Proyectos y tareas | Proyectos con objetivo, responsable y fechas; tablero de tareas con prioridades, subtareas, dependencias, comentarios y vínculos a órdenes. Se previenen dependencias circulares y cierres con trabajo pendiente. | **Integrado.** Añadir responsables secundarios, bloqueos explícitos y porcentaje de avance si son necesarios para la gobernanza del área. |
| Recepción de discos | Flujos para entradas, devoluciones y salidas; checklist de condición, serie, documentos y ubicación; borradores, comentarios y evidencias; la finalización se bloquea si faltan verificaciones requeridas. | **Integrado.** Completar comprobante de entrega/recepción con doble confirmación cuando el proceso físico lo requiera. |
| Diagnóstico técnico | Asistente basado en reglas legibles, síntomas, lecturas disponibles y recomendaciones de inspección. Permite continuar a revisión o incidencia. | **Parcial.** Conservar explicación y validación humana; añadir catálogo controlado de pruebas y resultados. No presentarlo como inteligencia artificial o dictamen automático. |
| Nueva revisión | Registro de disco, fecha, lecturas SMART, temperatura, sectores, horas, resultado, observaciones y próxima revisión; puede generar seguimiento de incidencia u orden según las reglas vigentes. | **Integrado.** Confirmar plantillas, unidades de medida, evidencias obligatorias y umbrales técnicos autorizados por la organización. |
| Historial de revisiones | Consulta del historial del servidor y reportes con responsable, mediciones antes/después, observaciones y evidencia. | **Integrado.** La comparación existe dentro de cada revisión; falta una vista analítica para elegir revisiones históricas arbitrarias y visualizar tendencias. |
| Agenda de mantenimiento | Vistas de calendario, filtros por terminal, disco e indicador, lista sin fecha programada y programación o reprogramación con responsable y motivo. | **Integrado.** Añadir detección de conflictos de agenda y recordatorios solo con reglas y canales institucionales definidos. |
| Mantenimiento preventivo / Riesgos | Análisis de señales disponibles, comparación de lecturas recientes y configuración administrativa de políticas preventivas. | **Integrado con umbrales controlados.** No activar límites por defecto ni generar órdenes automáticamente. Mantener el análisis informativo mientras no existan valores aprobados. |
| Incidencias | Registro y seguimiento de estado, prioridad, SLA, análisis de síntomas/causa/acción correctiva, comentarios y evidencia. Algunas incidencias críticas crean una orden relacionada. | **Integrado.** Completar la validación del resultado por quien reportó o supervisa, el registro de reincidencias y los cierres con evidencia cuando aplique. |
| Órdenes de trabajo | Creación y consulta con activo, responsable, terminal, prioridad, vencimiento y estado; historial de cambios y relación con solicitudes o incidencias. | **Integrado.** Completar asignación de materiales y aceptación de cierre si el flujo operativo requiere autorización. Respetar reglas existentes para reapertura. |
| Alertas | Señales por revisiones vencidas, garantías, uso, SMART, sectores, temperatura, incidencias y órdenes; los escalamientos SLA se calculan con políticas configuradas. | **Parcial.** Hacer cada alerta accionable, con registro origen, severidad explicada, responsable y estado de atención. No enviar notificaciones externas sin consentimiento y configuración. |

### 3.4 Activos e inventario

| Apartado | Capacidades presentes | Madurez y cierre recomendado |
|---|---|---|
| Discos | Inventario con búsqueda y filtros, ficha técnica, identificadores QR/serie/etiquetas, asignación, estado, ciclo de vida, ubicación de resguardo, SMART, compras y revisiones. Incluye alta rápida, importación validada, edición masiva con motivo, versiones, papelera lógica, reservas y auditoría en cambios soportados. | **Integrado con conciliación inicial acotada.** Supervisores y Administradores pueden vincular un disco verificado físicamente a una bandeja vacía en el sistema, con motivo y auditoría. La consistencia de todas las ubicaciones e historial de asignaciones todavía requiere revisión. |
| Escáner y captura QR | Lectura QR, identificación por clave/serie/etiqueta, OCR local con confirmación humana y flujos de captura/validación. QR se puede utilizar desde dispositivos móviles bajo requisitos del navegador y conexión. | **Integrado con dependencias del dispositivo.** Mantener captura manual alternativa y reportar claramente disponibilidad de cámara, HTTPS, OCR y sincronización. |
| Unidades / Autobuses | Catálogo de unidades reales, búsqueda de unidades, alta rápida alfanumérica, operador actual y asociación a terminal según perfil. En la operación se seleccionan D1/D2 y discos disponibles/asignados. | **Integrado.** Acordar formato oficial del número económico y validar consistencia entre unidad activa, operador, terminal y bandejas. |
| Terminales y sitios | Catálogo, consulta y administración de terminales, estados y relaciones de acceso. | **Parcial.** Normalizar identificadores oficiales, región y responsable; definir el proceso de traslado o inactivación de una terminal. |
| Mapa de activos | Navegación conceptual por terminal, ubicación, rack, grabador, disco y cámara; permite llegar a registros relacionados desde algunos flujos. | **Parcial.** La jerarquía debe apoyarse en asociaciones persistentes y no solo en relaciones de texto o estado de demostración. |
| Grabadores DVR/NVR y bandejas | Catálogos de grabadores, opciones por terminal y bandejas; permite validar asignaciones utilizadas en las operaciones técnicas y conciliar una asignación inicial con verificación física. | **Parcial.** Completar expediente por equipo, capacidad, bahías, historial de cambios y relaciones persistentes de extremo a extremo. La conciliación inicial no reemplaza asignaciones existentes ni constituye inventario físico completo. |
| Cámaras e infraestructura | Inventario de cámaras y activos complementarios con ubicación, estado y relación con grabadores o terminales. | **Parcial.** Verificar qué formularios persisten en servidor y completar ciclo de vida, identificadores, evidencia y eventos de cambio. No se recibe telemetría en vivo. |
| Inventario y almacén | Existencias derivadas de discos serializados, límites mínimos/máximos, punto de reorden, alertas y reservas de discos disponibles. | **Integrado para discos.** El inventario de refacciones y materiales necesita un ciclo propio de entradas, salidas, ajustes y conciliación persistente. |
| Refacciones | Vista de almacén y catálogo para existencias y mínimos dentro de la experiencia actual. | **Parcial / validar persistencia.** Antes de usarlo como control de almacén, implementar kardex, unidad de medida, responsable, costo, reservas y auditoría en backend. |
| Proveedores y documentos corporativos | Registro de contacto y referencias de compras/documentos en pantallas corporativas. | **Demostración parcial.** La ficha del documento no equivale necesariamente al archivo almacenado; el registro de proveedor/documentos requiere persistencia central y permisos definidos. |
| Movimientos | Traslados de discos con origen/destino, responsable, motivo e historial persistido en los flujos conectados. | **Integrado.** Unificar el movimiento general con la captura D1/D2 sin perder el contexto técnico específico del intercambio. |
| Trazabilidad de discos | Expediente con actividad relacionada, revisiones, incidencias, órdenes, movimientos y eventos disponibles; incluye filtros temporales y salidas para consulta. | **Parcial por cobertura de eventos.** Completar el registro de cambios de extremo a extremo desde el servidor para que el expediente sea íntegro entre usuarios y terminales. |
| Reemplazos | Flujo por etapas, responsable, costos y relación entre disco retirado y disco nuevo; queda almacenado en el backend. | **Integrado.** Formalizar autorizaciones y cuándo (si corresponde) se actualiza el estado del activo; actualmente no debe asumirse que el cambio de etapa modifica por sí solo el inventario. |
| Favoritos | Favoritos por cuenta para acceso rápido a discos. | **Integrado.** Extender solo si hay una necesidad operativa; no usar favoritos como asignación de trabajo. |
| Papelera | Baja lógica de discos, exclusión de asignaciones nuevas y restauración controlada por perfiles autorizados. | **Integrado.** Conservar motivo, autor y política de retención; no habilitar purga irreversible sin aprobación organizacional. |

### 3.5 Administración, continuidad y gobierno

| Apartado | Capacidades presentes | Madurez y cierre recomendado |
|---|---|---|
| Catálogos compartidos | Opciones compartidas para ciertos campos operativos con alta controlada por perfiles permitidos. | **Parcial.** Ampliar únicamente a vocabularios aprobados; evitar que texto libre se convierta en estados o valores duplicados sin control. |
| SLA y escalamientos | Políticas por prioridad activables por Administración, registro de escalamiento y filtros de historial/carga. No hay tiempos aprobados por defecto. | **Integrado.** Capturar y validar objetivos oficiales por severidad antes de activar la medición. Los avisos actuales son internos. |
| Auditoría | Eventos de cambios operativos con actor, fecha y valores anterior/nuevo en los flujos que los registran; filtros y exportación. | **Parcial por cobertura.** Definir catálogo de eventos obligatorios y verificar que toda modificación crítica se registre desde el servidor. No confundir bitácora de negocio con auditoría de seguridad. |
| Evidencias | Carga de tipos permitidos vinculados a registros soportados; metadatos en PostgreSQL y archivos en almacenamiento configurado del servidor. | **Integrado.** Respaldar tanto metadatos como archivos, revisar retención y permisos, y controlar descargas con autenticación. |
| Comentarios y conversaciones | Comentarios por registro, respuestas, menciones y controles de visibilidad según rol en los módulos soportados. | **Integrado en entidades habilitadas.** Ampliar cobertura sin exponer notas privadas; registrar autor y fecha del servidor. |
| Centro de notificaciones | Avisos derivados de operación y preferencias del usuario en el navegador; notificaciones asociadas a comentarios en flujos soportados. | **Parcial.** Consolidar pendientes, asignaciones y menciones entre dispositivos. Correo, SMS o mensajería externa requieren proveedor y autorización. |
| Respaldos y recuperación | Respaldos manuales de PostgreSQL, verificación de archivo y checksum, y constancia de pruebas de restauración realizadas por Administración. | **Integrado con alcance manual.** No es una restauración automática. Definir calendario, retención y simulacros, e incluir evidencia almacenada en el plan de continuidad. |
| Integraciones | Estado de preparación para ERP, repositorios documentales, canales de comunicación, mapas y telemetría; exportación disponible. | **Referencia / pendiente.** Los conectores externos no están activos. Aprobar dueño, propósito, autenticación, datos compartidos y pruebas antes de construirlos. |

## 4. Las cinco mejoras priorizadas

| Mejora | Estado observado | Alcance empresarial recomendado |
|---|---|---|
| Buscador global | **Existe parcialmente.** Busca discos por clave/serie y ubicación, sitios, incidencias, órdenes y solicitudes disponibles en el estado cargado; ofrece accesos rápidos a Mi trabajo y Operación diaria. Las órdenes e incidencias se abren filtradas por identificador. | Ampliar a unidades, revisiones, intervenciones, reemplazos y usuarios permitidos; conservar límites de acceso y comunicar que la búsqueda depende de los datos cargados. |
| Cierre y entrega de jornada | **Integrado en Mi trabajo.** Guarda terminal, autor, nota, pendientes seleccionados y usuario/fecha de recepción en el servidor; cada pendiente conserva folio y enlace a su registro. | La entrega no reemplaza el cierre de incidencias u órdenes ni define por sí sola el horario del turno. Para automatizar asignaciones o calendarios hace falta acordar el procedimiento del departamento. |
| Asignación de inconsistencias | **Parcial.** Supervisión/Administración puede asignar un caso abierto a un técnico activo y fijar fecha objetivo; el técnico ve únicamente sus casos y puede iniciarlos en revisión. La resolución final sigue protegida para Supervisión/Administración. | Añadir comentarios/evidencia de corrección y reanálisis que confirme la resolución. Separar cerrar el caso de reparar automáticamente el activo. |
| Comparación de diagnósticos | **Parcial.** Hay lecturas antes/después por revisión e indicadores de tendencia sobre varias revisiones. | Permitir elegir dos revisiones del mismo activo, comparar valores y observaciones, graficar la evolución y exportar el informe. Mostrar datos faltantes y no inferir causalidad. |
| Filtros, vistas e informes | **Parcial.** El corte operativo incluye filtros de fecha, terminal, actividad y responsable, junto con descarga CSV; otras vistas mantienen filtros propios. | Extender vistas guardadas a reportes permitidos y ofrecer exportaciones comparativas. La programación y distribución automática de reportes aún requiere definiciones y canal autorizado. |

## 5. Herramientas transversales y controles de calidad

Estas capacidades deben comportarse de forma consistente en todos los apartados donde apliquen:

1. **Identidad y autorización:** registrar actor autenticado; validar rol, terminal y alcance en el servidor.
2. **Trazabilidad:** conservar estado anterior/nuevo, motivo, fecha y referencia del registro relacionado para cambios críticos.
3. **Ciclo de vida:** utilizar estados controlados y transiciones válidas; distinguir borrador, pendiente, en proceso, validación y cierre.
4. **Responsabilidad:** identificar quién ejecuta, quién aprueba y quién recibe cuando el proceso requiere separación de funciones.
5. **Evidencia:** asociar archivos a su registro, validar formato/tamaño, restringir acceso y respaldar archivos junto con sus metadatos.
6. **Errores y sincronización:** presentar errores recuperables claramente; las colas sin conexión deben indicar pendiente, sincronizado o requiere intervención.
7. **Indicadores:** mostrar definición, fuente, periodo, filtros y limitaciones; evitar porcentajes sin denominador o inferencias no sustentadas.
8. **Accesibilidad y operación móvil:** formularios utilizables por teclado y pantalla pequeña, alternativas manuales a QR/OCR y confirmación antes de acciones irreversibles.
9. **Consistencia de datos:** validar identificadores únicos y relaciones entre disco, bandeja, unidad, terminal y grabador antes de guardar.
10. **Cierre verificable:** cada caso de trabajo debe terminar con resultado documentado, responsable y evidencia requerida, o quedar explícitamente pendiente.

## 6. Secuencia recomendada para completar el producto

### Etapa 0 - Confirmar el alcance operativo

- Validar con usuarios responsables los roles, terminales, catálogo de estados, campos obligatorios y flujos D1/D2.
- Acordar qué indicadores son oficiales, sus fórmulas, periodos y umbrales preventivos.
- Separar funciones necesarias para salida inicial de mejoras futuras e integraciones externas.

### Etapa 1 - Confiabilidad del núcleo

- Probar en PostgreSQL los flujos persistentes de autenticación, discos, unidades, operaciones, revisiones, incidencias, órdenes y reemplazos.
- Confirmar límites por perfil y terminal llamando directamente a la API, no solo verificando el menú.
- Cerrar vacíos de auditoría, asociaciones e historial en operaciones críticas.
- Verificar restauración de respaldo y recuperación conjunta de datos y evidencias.

### Etapa 2 - Cierre del trabajo de campo

- Implementar cierre/entrega de jornada con pendientes enlazados a registros existentes.
- Completar seguimiento de casos del Centro de integridad con comentarios/evidencia de corrección y reanálisis.
- Hacer visibles los estados de sincronización de operaciones creadas sin conexión.

### Etapa 3 - Análisis y consulta empresarial

- Ampliar el buscador global con índices de entidades autorizadas y resultados con navegación contextual.
- Incorporar comparación seleccionable de revisiones y drill-down desde indicadores.
- Homologar filtros, vistas y exportaciones sin mezclar datos de demostración con datos persistidos.

### Etapa 4 - Ampliaciones sujetas a aprobación

- Completar inventario de refacciones, proveedores y documentos si forman parte del alcance operativo.
- Evaluar notificaciones externas, integraciones ERP/documentales y reportes programados con requisitos de seguridad y soporte.
- Considerar automatizaciones solo con reglas aprobadas, historial y posibilidad de revisión humana.

## 7. Criterio de cierre funcional

Un apartado puede considerarse listo para operación empresarial cuando:

- el usuario completa el flujo desde alta hasta cierre sin depender de datos de demostración;
- los datos sobreviven a una nueva sesión, navegador y equipo mediante el backend autorizado;
- los permisos se verifican en API y aplican el alcance de terminal requerido;
- cambios críticos tienen historial consultable y responsable confiable;
- existen pruebas para casos normales, permisos denegados, duplicados, datos incompletos y errores de sincronización;
- reportes e indicadores documentan su fórmula, periodo y fuente;
- los procedimientos operativos, soporte, respaldo y recuperación están documentados y probados.

Este catálogo prioriza cobertura y control, pero no sustituye la aprobación de procesos, umbrales, permisos ni políticas de retención por parte de la organización.
