BEGIN;

CREATE TABLE IF NOT EXISTS regiones (
    id BIGSERIAL PRIMARY KEY,
    codigo VARCHAR(20) NOT NULL UNIQUE,
    nombre VARCHAR(120) NOT NULL UNIQUE,
    activa BOOLEAN NOT NULL DEFAULT TRUE
);

ALTER TABLE terminales
    ADD COLUMN IF NOT EXISTS region_id BIGINT REFERENCES regiones(id);

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS jefe_id BIGINT REFERENCES usuarios(id);

CREATE INDEX IF NOT EXISTS idx_terminales_region
    ON terminales (region_id);
CREATE INDEX IF NOT EXISTS idx_usuarios_jefe
    ON usuarios (jefe_id);

COMMIT;
