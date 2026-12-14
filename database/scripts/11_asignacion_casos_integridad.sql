ALTER TABLE casos_integridad
    ADD COLUMN IF NOT EXISTS tecnico_asignado VARCHAR(100);

ALTER TABLE casos_integridad
    ADD COLUMN IF NOT EXISTS asignado_por VARCHAR(100);

ALTER TABLE casos_integridad
    ADD COLUMN IF NOT EXISTS fecha_asignacion TIMESTAMP;

ALTER TABLE casos_integridad
    ADD COLUMN IF NOT EXISTS fecha_objetivo DATE;

CREATE INDEX IF NOT EXISTS idx_integridad_tecnico_estado
    ON casos_integridad (tecnico_asignado, estado, ultima_deteccion DESC);
