# Data Architecture & Persistence Layer

La aplicación mantiene el inventario y la trazabilidad en una base relacional PostgreSQL mediante JPA/Hibernate. El modelo tiene más de 30 entidades; esta vista se concentra en inventario, unidades, bandejas, movimientos, revisiones y auditoría.

## Database Configuration

| Service/Module | DB Type | Profile | Driver | Connection | Migration Tool |
|---|---|---|---|---|---|
| Backend runtime | PostgreSQL | Default | PostgreSQL JDBC | URL configurable por entorno; por defecto, `localhost:5432/gho_pruebas` | No se encontró Flyway ni Liquibase. El esquema base está en `database/scripts/01_schema.sql`; `02_bandejas_asignacion_actual.sql` agrega el modelo de bandejas. Hibernate también actualiza el esquema. |
| Backend tests | H2 | Test | H2 | Base en memoria `trazabilidad`, modo de compatibilidad PostgreSQL | Sin herramienta de migración; Hibernate crea y elimina el esquema de prueba. |
| Frontend | No aplica | All | No aplica | Consume el backend; no es propietario de una base de datos | No aplica |

Las credenciales de PostgreSQL se suministran por variables de entorno y no se documentan aquí. No se encontró `data.sql` ni `import.sql`; existe un script PowerShell para preparar datos de prueba. Para cambios de esquema de producción conviene adoptar migraciones versionadas y aditivas, en vez de depender de una actualización automática.

## Data Ownership per Service

La solución tiene un solo backend propietario de los datos; no se encontraron servicios desplegados con bases aisladas.

| Service | Tables Owned | ORM Framework | Caching | Notes |
|---|---|---|---|---|
| Spring Boot backend - inventario y flota | `discos`, `terminales`, `unidades`, `grabadores`, `bandejas`, `asignaciones_disco_actuales`, `racks`, `camaras`, `refacciones` | Spring Data JPA / Hibernate | No se encontró caché de aplicación | Es propietario del inventario y del catálogo de posiciones físicas. |
| Spring Boot backend - operación y trazabilidad | `movimientos_activos`, `operaciones_diarias_tecnicas`, `intervenciones_tecnicas`, `revisiones`, `incidencias`, `ordenes_trabajo`, `archivos_evidencia`, `recepciones_discos`, `reservas_inventario`, `registros_captura_qr`, `eventos_operativos`, `versiones_disco` | Spring Data JPA / Hibernate | No se encontró caché de aplicación | Las operaciones diarias actualizan la asignación vigente cuando la unidad usa bandejas; las intervenciones guardan su registro y auditoría, pero no cambian esa asignación. |
| Spring Boot backend - seguridad y colaboración | `usuarios`, `roles`, `preferencias_usuario`, `comentarios_operativos`, `notificaciones_mencion` y solicitudes relacionadas | Spring Data JPA / Hibernate | No se encontró caché de aplicación | La identidad de responsable de varias operaciones se conserva como texto, no como clave foránea. |
| Spring Boot backend - proyectos y reportes | Proyectos, tareas, dependencias y reportes internos | Spring Data JPA / Hibernate | No se encontró caché de aplicación | Dominio separado funcionalmente, en la misma base de datos. |
| React frontend | Estado de pantalla y formularios | No aplica | Estado en memoria del cliente | El backend sigue siendo la fuente de verdad para el inventario persistido. |

## Entity Model

El modelo conserva las ubicaciones heredadas del disco y agrega entidades independientes para bandejas y asignaciones actuales. Las operaciones diarias de unidades configuradas con bandejas validan y actualizan la asignación vigente dentro de una transacción. Las revisiones e intervenciones técnicas son entidades distintas: una revisión se relaciona con un disco; una intervención se relaciona con una unidad y puede referenciar bandeja y discos.

| Current entity | Source file |
|---|---|
| `Terminal` | [Terminal.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Terminal.java) |
| `Unidad` | [Unidad.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Unidad.java) |
| `Grabador` | [Grabador.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Grabador.java) |
| `Bandeja` | [Bandeja.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Bandeja.java) |
| `AsignacionDiscoActual` | [AsignacionDiscoActual.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/AsignacionDiscoActual.java) |
| `Disco` | [Disco.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Disco.java) |
| `MovimientoActivo` | [MovimientoActivo.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/MovimientoActivo.java) |
| `OperacionDiariaTecnica` | [OperacionDiariaTecnica.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/OperacionDiariaTecnica.java) |
| `IntervencionTecnica` | [IntervencionTecnica.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/IntervencionTecnica.java) |
| `Revision` | [Revision.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Revision.java) |
| `Incidencia` | [Incidencia.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Incidencia.java) |
| `OrdenTrabajo` | [OrdenTrabajo.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/OrdenTrabajo.java) |
| `EventoOperativo` | [EventoOperativo.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/EventoOperativo.java) |
| `ArchivoEvidencia` | [ArchivoEvidencia.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/ArchivoEvidencia.java) |
| `Rol` | [Rol.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Rol.java) |
| `Usuario` | [Usuario.java](../../../../../backend/src/main/java/mx/gho/trazabilidad/entity/Usuario.java) |

<!-- mermaid-checked: every attribute is `<type> <name> [<key>] ["<description>"]` with at most one of PK/FK/UK, no \n in descriptions, no {} in descriptions, every relationship label is double-quoted -->
```mermaid
erDiagram
    Terminal o|--o{ Unidad : "optional terminal"
    Terminal o|--o{ Grabador : "optional location"
    Terminal o|--o{ Usuario : "optional user scope"
    Unidad o|--o| Grabador : "optional one to one recorder"
    Grabador ||--o{ Bandeja : "contains physical bays"
    Bandeja ||--o| AsignacionDiscoActual : "current disk"
    Disco ||--o| AsignacionDiscoActual : "installed at most once"
    Terminal o|--o{ Disco : "current location"
    Unidad o|--o{ Disco : "current assignment"
    Grabador o|--o{ Disco : "current bay"
    Rol ||--o{ Usuario : "grants role"
    Disco ||--o{ MovimientoActivo : "has asset movements"
    Unidad o|--o{ MovimientoActivo : "optional movement unit"
    Unidad ||--o{ OperacionDiariaTecnica : "operation unit"
    Bandeja o|--o{ OperacionDiariaTecnica : "optional operation bay"
    Disco ||--o{ OperacionDiariaTecnica : "removed disk"
    Disco ||--o{ OperacionDiariaTecnica : "installed disk"
    Unidad ||--o{ IntervencionTecnica : "intervention unit"
    Bandeja o|--o{ IntervencionTecnica : "optional intervention bay"
    Disco o|--o{ IntervencionTecnica : "removed in intervention"
    Disco o|--o{ IntervencionTecnica : "installed in intervention"
    Disco ||--o{ Revision : "has reviews"
    Disco o|--o{ Incidencia : "optional disk incident"
    Terminal {
        int id PK
        string codigo UK
        string nombre
        bool activo
    }
    Unidad {
        int id PK
        string clave UK
        int terminalId FK
        bool activo
    }
    Grabador {
        int id PK
        int terminalId FK
        int unidadId FK
        int capacidadMaxima
        bool activo
    }
    Bandeja {
        int id PK
        int grabadorId FK
        string posicion
        string codigoQr UK
        bool activa
    }
    AsignacionDiscoActual {
        int id PK
        int bandejaId FK
        int discoId FK
        datetime fechaAsignacion
    }
    Disco {
        int id PK
        string clave UK
        string numeroSerie
        int unidadActualId FK
        int terminalActualId FK
        int grabadorActualId FK
        string bahia
        string estado
    }
    MovimientoActivo {
        int id PK
        int discoId FK
        int unidadId FK
        string tipo
        string responsable
        date fecha
    }
    OperacionDiariaTecnica {
        int id PK
        int unidadId FK
        int discoBajaId FK
        int discoSubeId FK
        int bandejaId FK
        string observacion
        datetime fecha
    }
    IntervencionTecnica {
        int id PK
        int unidadId FK
        int bandejaId FK
        int discoRetiradoId FK
        int discoInstaladoId FK
        string tecnico
        string estado
    }
    Revision {
        int id PK
        int discoId FK
        date fechaRevision
        string resultado
        long incidenciaId "logical reference, not a foreign key"
        long ordenTrabajoId "logical reference, not a foreign key"
    }
    Incidencia {
        int id PK
        int discoId FK
        string activoTipo
        string activoId
        string estado
    }
    OrdenTrabajo {
        int id PK
        long incidenciaId "logical reference, not a foreign key"
        string activoTipo
        string activo
        string estado
    }
    Rol {
        int id PK
        string nombre
    }
    Usuario {
        int id PK
        int rolId FK
        int terminalId FK
        string username UK
        string password
    }
    EventoOperativo {
        int id PK
        string entidadTipo
        string entidadId "polymorphic reference, not a foreign key"
        string usuario
    }
    ArchivoEvidencia {
        int id PK
        string tipoObjetivo
        string idObjetivo "polymorphic reference, not a foreign key"
        string nombreAlmacenado UK
    }
```

### Implemented model and remaining movement-history design

The implemented model keeps both disk and tray QR labels, associates at most one recorder with a unit, and derives the stable tray code from the terminal catalog. Legacy recorder and disk-location fields remain for compatibility; the current tray assignment is a separate relation.

| Proposed entity | Responsibility and constraints |
|---|---|
| `Terminal.codigo` - implemented | Optional during rollout, normalized to uppercase, unique, and required to create tray QR codes. It cannot change after trays reference the terminal. |
| `Grabador.unidad_id` - implemented | Optional for legacy data; unique when present. The API validates one recorder per unit and that recorder and unit belong to the same terminal. |
| `Bandeja` - implemented | Independent physical bay under a recorder. The API creates immutable `BASE-UNIDAD-D03` QR codes and enforces unique position per recorder and unique QR. |
| `AsignacionDiscoActual` - implemented | Current disk-to-tray relation with unique constraints on both `bandeja_id` and `disco_id`. Daily operations update this relation transactionally for units configured with trays. |
| `MovimientoDisco` - pending | Append-only history with tray, removed and installed disk references, reason, observations, responsible user, event time, and location snapshots. Support initial installation and removal by allowing one side of the disk pair to be absent; reject a record with neither disk or the same disk on both sides. |
| `EvidenciaMovimiento` - pending | Optional evidence linked directly to a dedicated movement record. Current `ArchivoEvidencia` uses a polymorphic target identifier and has no JPA foreign key. |
| `MovimientoDisco.reversa_de_id` | Optional self-reference for a correction or reversal. Keep the original movement unchanged and preserve the correction reason, authorizer, and responsible user. |

<!-- mermaid-checked: every attribute is `<type> <name> [<key>] ["<description>"]` with at most one of PK/FK/UK, no \n in descriptions, no {} in descriptions, every relationship label is double-quoted -->
```mermaid
erDiagram
    Terminal ||--o{ Unidad : "has units"
    Unidad ||--o| Grabador : "has one on-board recorder"
    Grabador ||--o{ Bandeja : "contains physical bays"
    Bandeja ||--o| AsignacionDiscoActual : "has current assignment"
    Disco ||--o| AsignacionDiscoActual : "is installed once"
    Bandeja ||--o{ MovimientoDisco : "has movement history"
    Disco o|--o{ MovimientoDisco : "is removed in"
    Disco o|--o{ MovimientoDisco : "is installed in"
    Usuario ||--o{ MovimientoDisco : "is responsible"
    MovimientoDisco ||--o{ EvidenciaMovimiento : "has evidence"
    MovimientoDisco o|--o{ MovimientoDisco : "is reversed by"
    Terminal {
        int id PK
        string codigo UK
        string nombre
    }
    Unidad {
        int id PK
        string clave UK
        int terminalId FK
    }
    Grabador {
        int id PK
        int unidadId FK
        string tipo
    }
    Bandeja {
        int id PK
        int grabadorId FK
        string posicion
        string codigoQr UK
    }
    Disco {
        int id PK
        string clave UK
        string numeroSerie
        string estado
    }
    AsignacionDiscoActual {
        int id PK
        int bandejaId FK
        int discoId FK
        datetime asignadoEn
        int asignadoPor FK
    }
    MovimientoDisco {
        int id PK
        int bandejaId FK
        int discoRetiradoId FK
        int discoInstaladoId FK
        int responsableId FK
        int reversaDeId FK
        string motivo
        datetime fecha
    }
    EvidenciaMovimiento {
        int id PK
        int movimientoId FK
        string storageKey
    }
    Usuario {
        int id PK
        string username UK
    }
```

Migration strategy: `02_bandejas_asignacion_actual.sql` adds the schema without dropping or rewriting existing tables. No current assignments are backfilled automatically: legacy recorder, unit, and bay values must be reconciled before they can safely identify a physical tray. Existing disk QR URLs and historical `operaciones_diarias_tecnicas` and `movimientos_activos` rows remain unchanged. For configured units, daily operations currently update both the current assignment and legacy disk-location fields in one transaction; treat the assignment row as authoritative and do not introduce another independent writer.

## Key Repository Methods

| Service | Repository | Notable Methods | Purpose |
|---|---|---|---|
| Inventory | `DiscoRepository` | `findByClaveIgnoreCase`, `findByNumeroSerieIgnoreCase`, `findByUnidadActualId`, `findByGrabadorActualId`, `findByIdAndEliminadoFalseForUpdate` | Resolve disk identifiers, inspect current locations, and lock a disk for an operation. |
| Fleet | `UnidadRepository` | `findByClave`, `findByActivoTrueOrderByClaveAsc`, `findByIdForUpdate` | Resolve active units and lock a unit during the existing daily operation. |
| Recording equipment | `GrabadorRepository` | `findByTerminalId`, `findByActivoTrue`, `findByIdForUpdate` | Find recorders by current terminal and lock them for assignment validation. |
| Physical locations | `BandejaRepository` | `findByCodigoQr`, `buscarCatalogo`, `buscarPorId` | Resolve immutable tray codes, list the catalog, and show any current assignment. |
| Current assignments | `AsignacionDiscoActualRepository` | `findByBandejaId`, `findByDiscoId` | Read a tray's current disk or find the tray holding a disk; uniqueness is enforced by the database. |
| Existing movements | `MovimientoActivoRepository` | `findAllByOrderByFechaDesc`, `findByDiscoIdOrderByFechaDesc` | Read all movements or a disk's movement history. |
| Daily operations | `OperacionDiariaTecnicaRepository` | `findAllByOrderByFechaDescIdDesc`, `findByUnidadTerminalIdOrderByFechaDescIdDesc` | Read daily operations globally or within the authenticated user's terminal. |
| Technical interventions | `IntervencionTecnicaRepository` | `Optional<IntervencionTecnica> findByClaveSincronizacion(String)`, `List<IntervencionTecnica> findByFechaInicioGreaterThanEqualAndFechaInicioLessThanOrderByFechaInicioDesc(LocalDateTime, LocalDateTime)`, `search(String, String, Long, Long, Long, String, String, LocalDateTime, LocalDateTime, Pageable)` | Support idempotent offline synchronization, date-based retrieval, and filtered intervention history. |
| Audit | `EventoOperativoRepository` | `findByEntidadTipoAndEntidadIdOrderByFechaDesc`, `buscarEventos(...)` | Read entity audit events and page/filter by type, id, action, user, and time range. |
| Reviews | `RevisionRepository` | `List<Revision> findByDiscoIdOrderByFechaRevisionDesc(Long)`, `Optional<Revision> findBySolicitudId(String)`, `findUltimaPorDisco(List<Long>)`, `findByResponsable(String)`, `findByResultado(String)` | Read review history and latest review per disk; support idempotent submission by request ID. |
| Incidents and work orders | `IncidenciaRepository`, `OrdenTrabajoRepository` | `findAllByOrderByFechaCreacionDesc`, `findFirstByIncidenciaIdOrderByIdAsc` | Read incident history and resolve work orders by their scalar incident reference. |
| Users | `UsuarioRepository` | `findByUsername`, `findByActivoTrue`, `findByRolId` | Resolve authenticated users and roles. |

The review service transaction saves the review, updates disk readings and next-review date, creates an incident and follow-up work order when findings exist, and records an audit event. At critical priority, the incident service also creates an automatic order, so the current review path can produce two orders for one finding. The technical-intervention transaction saves its record and event, but does not update current disk-to-tray assignments; that state change belongs to the daily-operation flow.

## Caching Strategy

No application cache annotations, cache provider, or explicit Hibernate second-level cache configuration were found. Inventory and history are fetched through repository/API calls; correctness of current assignments should not depend on a cache.

## Data Ownership Boundaries

The backend modules share one PostgreSQL database and one JPA entity model. Inventory, operations, reviews, interventions, and audit are logically separate domains but are not isolated services or schemas. The frontend calls the backend and is not an authoritative store for assignments. Daily operations atomically write operation history, current assignment, disk locations, and audit events. Review creation may also write incident and work-order records inside its transaction. Interventions are independently persisted and audited; they do not mutate the current assignment.

### Data Classification & Sensitivity

| Entity | Sensitive Fields | Classification (PII/PHI/PCI/None) | Controls in Place |
|---|---|---|---|
| `Usuario` | `nombre`, `username`, `password` | PII and authentication data | Passwords are encoded with BCrypt before persistence. No field-level masking or database encryption-at-rest configuration was found. |
| `MovimientoActivo`, `OperacionDiariaTecnica`, `IntervencionTecnica`, `Revision`, `Incidencia`, `OrdenTrabajo`, `EventoOperativo`, `ArchivoEvidencia` | Responsible username/name, driver, technician, notes, timestamps, original evidence filename | PII when a value identifies a person | Access is authenticated; no field-level masking or database encryption-at-rest configuration was found. |
| `RegistroCapturaQr` | Driver name and captured operation details | PII | Captured through authenticated application workflows; no field-level masking or encryption-at-rest configuration was found. |
| Disk, unit, recorder, and review inventory | Asset identifiers, location, SMART and operational condition | Operationally sensitive; no PHI or PCI identified | Role-based application access exists for some operations. No field-level masking or database encryption-at-rest configuration was found. |

No payment-card data or patient health data was identified in the reviewed core model.
