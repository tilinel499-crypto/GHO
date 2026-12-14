# Core Business Workflows

HDO supports technicians and supervisors who track storage devices across fleet equipment, record daily operations and maintenance, and preserve evidence and audit history. Disk identity remains separate from the physical bay identity so replacing a disk does not change the tray label.

## Domain Entities

| Entity | Service / Bounded Context | Description | Key Relationships |
|---|---|---|---|
| Terminal | Fleet and locations | Catalog used to locate units and recorders; its stable code contributes to tray QR identifiers. | Can contain units and recorders; current disks also retain a terminal location. |
| Unidad | Fleet | Bus or other fleet unit receiving recording equipment and technical work. | May belong to a terminal and recorder; has daily operations and interventions. |
| Disco | Inventory | Physical storage device with permanent identity, serial, condition, and review measurements. | Has optional current location; relates to reviews, incidents, movements, and daily operations. |
| Grabador | Recording equipment | DVR/NVR associated with at most one unit when configured. | Belongs to an optional terminal and unit; contains physical trays. |
| Bandeja | Physical location | Stable position whose QR identifies the location rather than the disk. | Belongs to a recorder; may have one current assignment and appears in operations or interventions. |
| AsignacionDiscoActual | Current location | Current relation between a disk and physical tray. | Unique per tray and disk; updated by daily operations for configured units. |
| OperacionDiariaTecnica | Fleet operation | Record of the disk removed and disk installed during the daily exchange, with position, driver, destination, condition, and responsible user. | Belongs to one unit; references two disks and optionally a tray. |
| Revision | Technical maintenance | Review result and before/after measurement snapshots for one disk. | Belongs to one disk; stores incident and work-order identifiers as scalar values, not foreign keys. |
| IntervencionTecnica | Technical maintenance | Work record with activity, reason, status, technician, and optional disk/tray context. | Belongs to one unit; may reference a tray and removed/installed disks. It does not update current assignment. |
| Incidencia | Incident management | Reported issue with status, severity, owner, and analysis. | May relate to a disk; non-disk assets use textual type and identifier. |
| OrdenTrabajo | Work management | Action record with asset, terminal, owner, priority, and lifecycle. | Stores `incidenciaId` as a scalar identifier rather than a JPA relationship. |
| Usuario and Rol | Identity and authorization | Authenticated account, role, and optional terminal scope. | Each user belongs to a role and may be scoped to a terminal; operational records often keep the responsible username as text. |
| EventoOperativo | Audit | Operational event with actor, action, values, and timestamp. | Uses a polymorphic entity type and identifier, not a foreign key. |
| ArchivoEvidencia | Evidence | File metadata for an uploaded operational document or image. | Uses a polymorphic target type and identifier, not a foreign key. |
| MovimientoActivo | Asset history | Record of a disk movement with optional unit, reason, responsible value, and date. | Relates to a disk and optionally a unit; distinct from the daily disk exchange. |

## Service-to-Domain Mapping

| Service | Domain Context | Owned Entities | External Dependencies |
|---|---|---|---|
| React frontend | User interaction | No authoritative persisted domain entities | Backend API; camera or barcode reader for QR input |
| Spring Boot backend | Inventory, fleet, operations, reviews, interventions, incidents, work orders, evidence, and audit | Current JPA entities, including `Disco`, `Unidad`, `Terminal`, `Grabador`, `Bandeja`, `AsignacionDiscoActual`, `OperacionDiariaTecnica`, `IntervencionTecnica`, `Revision`, `Incidencia`, `OrdenTrabajo`, `MovimientoActivo`, `ArchivoEvidencia`, `EventoOperativo`, `Usuario`, and `Rol` | PostgreSQL in runtime; H2 in tests |

The repository is a single application with a shared database, not a set of independently deployed domain services. Daily operations are the current flow that changes tray assignment; technical interventions record work but do not change assignment. The frontend is not authoritative for either state.

## Primary Workflows

### Workflow 1: Existing disk QR and daily operation

1. A disk QR currently carries a disk identifier and opens the disk operation capture. The existing QR must remain valid.
2. The scanner loads the server inventory and resolves a scanned key or serial to a disk.
3. If a review reminder is due, the user can record whether the review was attended; otherwise the user can open the operation form.
4. The current daily operation form selects a unit, one disk going down, one disk going up, and an observation.
5. The backend locks the unit and both disks, verifies the outgoing disk is assigned to the unit and the incoming disk is not assigned to a unit, stores responsible and timestamp, changes the disk-to-unit links, and writes audit events in one transaction.

For units without configured trays, this remains the legacy unit-based process. Units with trays follow Workflow 3 and must identify the physical tray and pass current-assignment validation.

### Workflow 2: Tray-based operation and movement-history boundary

1. The technician scans either the disk QR or the tray QR. Disk QR remains a permanent device identity; tray QR resolves the permanent physical position.
2. The tray code uses the agreed `BASE-UNIDAD-BANDEJA` format, for example `ATL-12345-D03`. `BASE` comes from a stable, unique code in the terminal catalog. The bus has one recorder, so the recorder code is not included.
3. The application reads the current assignment for that tray. A configured unit with no reconciled assignment is blocked from exchange until the assignment is resolved; it is not treated as an available empty tray.
4. The technician selects the incoming disk and a required reason. The current daily-operation screen validates the current disk, incoming disk, and tray before saving.
5. The backend locks the unit, tray, and disk records, verifies the expected current assignment, updates the assignment and disk locations, records the operation, and writes audit events in one transaction.
6. A separate immutable movement entity, reversal workflow, and expanded disk-scan eligibility flow remain future design work; they are not implemented by `IntervencionTecnica`.

### Workflow 3: Tray catalog and gradual daily-operation integration (implemented)

1. A supervisor or technician assigns a stable short code to the terminal and associates at most one recorder with a unit from the same terminal.
2. The client submits the recorder and a physical position such as `D03` to `POST /api/bandejas`.
3. The backend verifies the unit/terminal relationship, the recorder capacity, and that the position is unused.
4. The backend stores an immutable QR code in the form `BASE-UNIDAD-D03`; later terminal-code changes and recorder/unit changes are blocked once trays exist.
5. `GET /api/bandejas` and `GET /api/bandejas/{id}` return the location and any current assignment.
6. During a daily operation, units without trays keep the legacy unit-based flow. For units with trays, the technician scans or selects a tray; the backend requires a reconciled current assignment and verifies that the outgoing disk matches it.
7. The backend locks the unit, both disks, and selected tray, then stores the tray reference, updates the current assignment and legacy disk location fields, and writes the operation and audit events in the same transaction.
8. A missing assignment, wrong tray, stale outgoing disk, or incoming disk already assigned to a unit or tray rejects the entire operation. Existing historical operations remain valid with no tray reference.

The current-assignment table enforces one disk per tray and one tray per disk. Existing disk locations are not backfilled automatically; configured trays without a reconciled assignment remain blocked until they are reconciled through an authorized process.

### Workflow 4: Proposed correction and history

1. A user searches movement history by unit, tray, disk, or date range.
2. A normal user cannot edit or delete a movement.
3. An authorized supervisor creates a reversal or adjustment with a reason and a reference to the original movement.
4. The original remains visible; the correction records its authorizer, responsible user, time, and effect on current assignment.

### Workflow 5: Technical disk review

1. The technician selects an active disk, captures the review date, next review date, result, observations, and new measurements, while the authenticated account supplies the responsible identity.
2. The backend validates the date order, findings notes, authenticated user, request idempotency, disk eligibility, and active preventive thresholds. It locks the disk before reading its prior measurements.
3. The service stores the before/after measurement snapshots in `Revision`, updates the disk readings and next-review date, and records the review event in one transaction.
4. If the result is `Con hallazgos`, the service creates an `Incidencia` and exactly one review follow-up `OrdenTrabajo` in the same transaction. Alert severity determines whether their priority is `Alta` or `Critica`; no due date is generated automatically. The review-specific incident creation path suppresses the separate automatic critical order; critical incidents created outside a review retain their normal automatic order.
5. Evidence may be attached to the disk or saved review through the evidence feature. The evidence metadata identifies its target polymorphically rather than through a relational foreign key.

### Workflow 6: Technical intervention and offline synchronization

1. A technician records the active unit, activity, reason, status, outcome, start time, and optional tray or disk references. The authenticated account becomes the technician recorded by the backend.
2. The service checks unit access for the user's terminal, resolves any supplied tray against that unit, validates disk references, and uses the synchronization key to avoid duplicate creation.
3. The service saves the intervention and its operational audit event in one transaction. This workflow does not update the current disk-to-tray assignment or disk location.
4. If the frontend cannot submit, it stores the request in its local retry queue and resends it with the same synchronization key when connectivity returns.
5. Later status changes require the owning technician or an administrator. A finalization requires an end time; successful changes are audited.

## Cross-Service Data Flows

There are no cross-service database calls or service-to-service REST calls in the current repository. The frontend sends authenticated requests to the Spring Boot backend, which reads and writes the shared PostgreSQL database. Daily tray operations stay within one transaction: tray lookup, assignment check, operation insert, assignment change, disk location updates, and audit inserts either all commit or all roll back. Review creation may invoke incident and work-order services internally; these writes share the review transaction. Intervention creation persists the intervention and event but does not touch the assignment table.

## Business Workflow Sequence

### Diagram 1: Technician workflow

This view shows the technician's field steps. The QR identifies the physical tray; the current disk is displayed from the server catalog, and the technician chooses the incoming disk and records the observation.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Tech as "Technician"
    participant Phone as "HDO on phone"
    participant Catalog as "Tray catalog API"
    participant Operation as "Daily operation API"
    participant DB as "Application database"

    Tech->>Phone: Open daily operation and select unit
    Phone->>Catalog: Load tray catalog
    Catalog->>DB: Read active trays and current assignments
    DB-->>Catalog: Return tray codes and expected disks
    Catalog-->>Phone: Show available trays
    Tech->>Phone: Start camera or reader
    Tech->>Phone: Scan tray QR with camera or reader
    Phone->>Phone: Match scanned code to active tray
    alt QR is unknown or inactive
        Phone-->>Tech: Show error and allow another scan
    else QR is recognized
        Phone->>Phone: Open operation form with selected tray
        Phone-->>Tech: Show unit, tray, and expected disk
        Tech->>Phone: Choose incoming disk and observation
        opt Observation is Other
            Tech->>Phone: Enter observation detail
        end
        Tech->>Phone: Review and save operation
        Phone->>Operation: Submit unit, tray, disks, and observation
        Operation-->>Phone: Return saved result or validation error
        Phone-->>Tech: Show result and refreshed inventory
    end
```

### Review capture and follow-up sequence

This sequence documents the implemented transactional review path. A finding creates an incident and one linked follow-up order. The review-specific incident path does not create a second automatic order; standalone critical incidents continue to create their automatic critical order.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Tech as "Technician"
    participant UI as "Review capture"
    participant Service as "Review service"
    participant DB as "Application database"
    participant Incident as "Incident service"
    participant WorkOrder as "Work order service"

    Tech->>UI: Submit disk readings and review outcome
    UI->>Service: Send request and authenticated identity
    Service->>Service: Validate dates findings and identity
    Service->>DB: Check request key and lock disk
    DB-->>Service: Existing request or active disk
    alt Request already processed with same data
        Service-->>UI: Return existing review
    else New request
        Service->>Service: Evaluate preventive thresholds
        Service->>DB: Save review and update disk readings
        alt Review has findings
            Service->>Incident: Create incident for disk
            Incident->>DB: Save incident and audit event
            Service->>WorkOrder: Create follow up work order
            WorkOrder->>DB: Save work order and audit event
        else Review is compliant
            Note over Service: No incident or work order is created
        end
        Service->>DB: Save scalar follow up IDs and review audit event
        DB-->>Service: Commit transaction
        Service-->>UI: Return review and follow up IDs
    end
    UI-->>Tech: Show saved result and follow up
```

### Technical intervention and retry sequence

The browser queues failed submissions locally and retries with the same idempotency key. The server persists the intervention and audit event but leaves disk assignment unchanged.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant Tech as "Technician"
    participant UI as "Intervention screen"
    participant Queue as "Browser retry queue"
    participant Service as "Intervention service"
    participant DB as "Application database"

    Tech->>UI: Enter unit activity and reason
    UI->>Service: Submit with synchronization key
    alt Backend is available
        Service->>DB: Resolve active unit and check terminal access
        DB-->>Service: Unit and access result
        Service->>DB: Check synchronization key
        alt Key already exists
            DB-->>Service: Existing intervention
            Service-->>UI: Return existing record
        else New intervention
            Service->>DB: Resolve optional tray and disk references
            Service->>DB: Save intervention and operational event
            DB-->>Service: Commit transaction
            Service-->>UI: Return saved intervention
        end
    else Backend is unavailable
        UI->>Queue: Store failed submission locally
        loop When connectivity returns
            UI->>Service: Retry with the same synchronization key
            Service->>DB: Persist once or return existing record
            Service-->>UI: Confirm synchronization
            UI->>Queue: Remove synchronized request
        end
    end
    opt Technician changes status later
        UI->>Service: Submit requested status
        Service->>DB: Verify owner or administrator
        Service->>DB: Save status and audit event
        Service-->>UI: Return updated intervention
    end
    Note over Service,DB: Intervention does not update current disk assignment
```

### Daily operation system sequence

This view shows the server-side safeguards. For units with trays, the submitted outgoing disk must match the locked current assignment; for legacy units without trays, the existing unit assignment rule remains in effect.

<!-- mermaid-checked: every participant uses `participant Id as "Label"`, no \n in aliases/messages/notes, every alt/opt/loop closed by end, no `:` inside any alias -->
```mermaid
sequenceDiagram
    participant UI as "HDO interface"
    participant API as "Operations controller"
    participant Service as "Daily operation service"
    participant DB as "Application database"

    UI->>API: Submit daily operation
    API->>Service: Pass request and authenticated username
    Service->>Service: Validate distinct disks and observation
    Service->>DB: Lock unit and verify it is active
    DB-->>Service: Return unit
    Service->>DB: Lock both disks in deterministic order
    DB-->>Service: Return current disk records
    Service->>Service: Verify both disks are usable
    Service->>DB: Check whether the unit has configured trays
    DB-->>Service: Return tray configuration
    alt Unit has no trays
        Service->>Service: Verify outgoing disk belongs to unit
    else Unit has configured trays
        Service->>DB: Lock tray by QR and verify unit ownership
        DB-->>Service: Return active tray
        Service->>DB: Lock current tray assignment
        DB-->>Service: Return assigned disk
        Service->>Service: Verify outgoing disk matches assignment
    end
    Service->>DB: Verify incoming disk is not assigned elsewhere
    DB-->>Service: Return availability result
    alt Any validation fails
        Service->>DB: Roll back transaction
        Service-->>API: Return validation conflict
        API-->>UI: Show error without changing inventory
    else All validations pass
        Service->>DB: Save operation, responsible, and server time
        opt Tray is configured
            Service->>DB: Replace current assignment and update disk locations
        end
        Service->>DB: Save audit events for both disks
        DB-->>Service: Commit transaction
        Service-->>API: Return saved operation
        API-->>UI: Confirm success and updated inventory
    end
```

## Business Rules & Decision Logic

### Existing behavior

- Disk QR identifies the disk. It must not be removed or repurposed when tray QR is introduced.
- Daily operations require distinct outgoing and incoming disks. In legacy units, the outgoing disk must be assigned to the unit. In units with trays, it must match that tray's current assignment; incoming disks already assigned to a unit or tray are rejected.
- The authenticated user's name and server time are recorded for daily operations.
- Daily-operation observations are selected from a fixed set; only the `OTRA` option requires detail.
- A review must have a next-review date later than its capture date. Findings require observations; SMART warning or critical readings also require a findings result and justification.
- Review requests use a unique request ID and payload hash. Repeating the same request returns the saved review; reusing the ID with different data is rejected.
- A saved review updates the disk readings and next-review date. Findings create an incident and a work order within the same transaction; review-held incident/order IDs are scalar references, not foreign keys.
- Interventions require an active unit and terminal access. An optional tray must belong to that unit; any optional disks must exist and be accessible to the user.
- Intervention submissions use a synchronization key for retries. The frontend stores failed submissions in a local queue; the backend returns the existing intervention when that key was already processed.
- Only the technician who owns an intervention or an administrator can change its status. Finalizing requires an end time; technician changes to closed records are rejected, and accepted status changes are audited.
- An intervention records its work context only; it does not change the current tray assignment or disk location.
- Work orders store incident and asset references as scalar values. Evidence stores its target as a polymorphic type and identifier; neither is a relational foreign key.
- Existing event rows are protected against update and delete by database triggers. The operation and movement tables do not currently have the same database-level immutability protection.

### Implemented Phase 1 rules

| Rule | Current behavior |
|---|---|
| Stable terminal code | Terminal codes are normalized to uppercase, unique, and cannot be changed after a tray references that terminal. |
| Recorder cardinality | A unit can have at most one associated recorder. The backend locks the unit while validating association and enforces a unique database constraint. |
| Recorder and unit location | An associated recorder and unit must belong to the same terminal. The relation stays optional for existing records during rollout. |
| Stable tray code | Tray codes use `BASE-UNIDAD-Dnn`, are stored as unique immutable values, and are not regenerated from display names. Position is unique per recorder and must fit its configured capacity. |
| Current assignment uniqueness | The schema allows at most one current disk per tray and at most one tray per disk. Daily operations update the existing assignment row in the same transaction. |
| Legacy preservation | Existing disk QR URLs, location fields, and historical operation/movement records are preserved. The migration deliberately does not backfill ambiguous assignments. |

### Implemented Phase 2 rules

| Rule | Required behavior |
|---|---|
| Correct outgoing disk | For configured units, require an active tray and a reconciled assignment; the outgoing disk must match it exactly. |
| Incoming disk eligibility | The incoming disk must exist, be active, not retired or destroyed, not assigned to a unit, and not assigned to another tray. Reservation and diagnostic-specific eligibility remain future work. |
| No-op prevention | Reject an operation when the incoming disk is the same as the outgoing disk. |
| Atomic operation | Lock the unit and both disks in deterministic order, then lock the selected tray and assignment. Save the operation, update current assignment and disk locations, and write audit events in one transaction. |
| Concurrent assignment | Row locks serialize operations that share a unit, tray, or disk. Database uniqueness constraints remain the final defense against duplicate current assignments. Dedicated concurrent-operation tests remain future work. |
| Required observation | Preserve existing observation options; only `OTRA` requires additional detail. |
| Responsible and time | Obtain the responsible user from the authenticated session and the event time from the server. |
| Legacy fallback | Units without trays keep the existing unit-based behavior; existing operation rows remain readable with a null tray reference. |

### Review and intervention rules

| Rule | Current behavior |
|---|---|
| Review eligibility | A review locks and checks the disk; inactive, retired, or destroyed disks cannot be reviewed. |
| Measurement integrity | Before/after readings are captured as review snapshots; current readings and next-review date are updated on the disk in the same transaction. |
| Preventive policy | Active thresholds must be complete. When a policy is active but incomplete, the review is rejected rather than evaluated with missing limits. |
| Findings follow-up | Findings create an incident and exactly one linked work order atomically with the review. Standalone critical incidents keep their automatic work order; review findings do not create a duplicate. A due date is not created automatically. |
| Intervention idempotency | A unique synchronization key prevents a client retry from creating duplicate intervention records. |
| Intervention assignment boundary | Intervention creation does not replace the daily-operation flow and does not mutate current disk-to-tray assignments. |

### Target rules - pending phases

| Rule | Required behavior |
|---|---|
| Immutable movement history | Do not edit or delete normal movement rows. Correct through a linked, authorized reversal or adjustment that preserves the original and the reason for correction. |
| Searchable history | Support paged history filters by unit, tray, disk, and date range. A movement must retain the location identity and relevant location snapshot even if a unit later changes base. |
| Retention risk | Do not infer imminent overwrite from days since disk replacement or review alone. Add retention alerts only when occupancy, oldest available recording, bitrate/camera count, and recording mode can be measured reliably. |

### Phased design gates

| Phase | Design outcome and acceptance gate |
|---|---|
| 1. Tray and current assignment model | **Implemented in backend.** Additive schema, stable terminal code, one-recorder-per-unit association, tray catalog API, and unique current assignment. No historical rows are deleted or backfilled. |
| 2. Integrate current daily operation | **Implemented gradually.** Units without trays retain the existing flow; configured units require a tray QR/selection and a reconciled matching assignment. The operation history includes an optional tray reference. |
| 3. Transactional movement validation | Extend the operation into a dedicated movement workflow, add concurrent-operation tests, and broaden eligibility rules for reserved or diagnostic-pending disks. |
| 4. History and audit | Add paged filters and authorized reversal/adjustment records; protect movement history against update and delete. |
| 5. Retention and overwrite monitoring | First verify that recording telemetry is available; then define the estimate and alerts from measured values. |

Phase 1 was implemented without frontend changes. Phase 2 adds gradual integration in the existing operation form and QR scanner. Before any legacy disk location is copied into the current assignment table, reconcile terminal, recorder, unit, and bay data; no automatic backfill has been run.
