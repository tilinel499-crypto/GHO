ALTER TABLE incidencias
    ADD COLUMN IF NOT EXISTS fecha_primera_respuesta TIMESTAMP;

CREATE TABLE IF NOT EXISTS politicas_sla (
    id BIGSERIAL PRIMARY KEY,
    prioridad VARCHAR(30) NOT NULL UNIQUE,
    respuesta_minutos INTEGER,
    resolucion_minutos INTEGER,
    activo BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_activacion TIMESTAMP,
    actualizado_por VARCHAR(100) NOT NULL,
    fecha_actualizacion TIMESTAMP NOT NULL,
    CONSTRAINT ck_politica_sla_respuesta
        CHECK (respuesta_minutos IS NULL OR respuesta_minutos BETWEEN 1 AND 525600),
    CONSTRAINT ck_politica_sla_resolucion
        CHECK (resolucion_minutos IS NULL OR resolucion_minutos BETWEEN 1 AND 525600),
    CONSTRAINT ck_politica_sla_activa_completa
        CHECK (NOT activo OR (respuesta_minutos IS NOT NULL AND resolucion_minutos IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS idx_politica_sla_activa_prioridad
    ON politicas_sla (activo, prioridad);

CREATE TABLE IF NOT EXISTS escalamientos_sla (
    id BIGSERIAL PRIMARY KEY,
    entidad_tipo VARCHAR(30) NOT NULL,
    entidad_id VARCHAR(100) NOT NULL,
    fase VARCHAR(20) NOT NULL,
    prioridad VARCHAR(30) NOT NULL,
    fecha_objetivo TIMESTAMP NOT NULL,
    fecha_escalamiento TIMESTAMP NOT NULL,
    responsable VARCHAR(100) NOT NULL,
    terminal VARCHAR(120) NOT NULL,
    detalle VARCHAR(500) NOT NULL,
    CONSTRAINT uk_escalamiento_sla_fase
        UNIQUE (entidad_tipo, entidad_id, fase),
    CONSTRAINT ck_escalamiento_sla_tipo
        CHECK (entidad_tipo IN ('INCIDENCIA', 'ORDEN_TRABAJO')),
    CONSTRAINT ck_escalamiento_sla_fase
        CHECK (fase IN ('RESPUESTA', 'RESOLUCION'))
);

CREATE INDEX IF NOT EXISTS idx_escalamiento_sla_fecha
    ON escalamientos_sla (fecha_escalamiento DESC);

CREATE INDEX IF NOT EXISTS idx_escalamiento_sla_responsable
    ON escalamientos_sla (responsable, fecha_escalamiento DESC);
