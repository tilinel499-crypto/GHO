CREATE TABLE IF NOT EXISTS entregas_turno (
    id BIGSERIAL PRIMARY KEY,
    terminal VARCHAR(120) NOT NULL,
    nota VARCHAR(1000),
    creado_por VARCHAR(100) NOT NULL,
    fecha_creacion TIMESTAMP NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    recibido_por VARCHAR(100),
    fecha_recepcion TIMESTAMP,
    CONSTRAINT ck_entrega_turno_estado CHECK (estado IN ('PENDIENTE', 'RECIBIDA')),
    CONSTRAINT ck_entrega_turno_recepcion CHECK (
        (estado = 'PENDIENTE' AND recibido_por IS NULL AND fecha_recepcion IS NULL)
        OR (estado = 'RECIBIDA' AND recibido_por IS NOT NULL AND fecha_recepcion IS NOT NULL)
    )
);

CREATE INDEX IF NOT EXISTS idx_entrega_turno_fecha
    ON entregas_turno (fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_entrega_turno_terminal_estado
    ON entregas_turno (terminal, estado);

CREATE TABLE IF NOT EXISTS entregas_turno_pendientes (
    id BIGSERIAL PRIMARY KEY,
    entrega_turno_id BIGINT NOT NULL REFERENCES entregas_turno (id) ON DELETE CASCADE,
    tipo VARCHAR(20) NOT NULL,
    folio VARCHAR(100) NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    fecha_objetivo DATE,
    CONSTRAINT ck_entrega_turno_pendiente_tipo CHECK (tipo IN ('Revision', 'Incidencia', 'Orden')),
    CONSTRAINT uk_entrega_turno_pendiente UNIQUE (entrega_turno_id, tipo, folio)
);

CREATE INDEX IF NOT EXISTS idx_entrega_turno_pendiente_parent
    ON entregas_turno_pendientes (entrega_turno_id);
