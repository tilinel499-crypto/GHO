ALTER TABLE revisiones
    ADD COLUMN IF NOT EXISTS solicitud_id VARCHAR(36),
    ADD COLUMN IF NOT EXISTS solicitud_hash VARCHAR(64),
    ADD COLUMN IF NOT EXISTS terminal_captura VARCHAR(150),
    ADD COLUMN IF NOT EXISTS incidencia_id BIGINT,
    ADD COLUMN IF NOT EXISTS orden_trabajo_id BIGINT;

CREATE UNIQUE INDEX IF NOT EXISTS uk_revisiones_solicitud_id
    ON revisiones (solicitud_id)
    WHERE solicitud_id IS NOT NULL;
