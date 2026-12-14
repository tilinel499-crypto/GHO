BEGIN;

CREATE TABLE IF NOT EXISTS validaciones_identificador_disco (
    id BIGSERIAL PRIMARY KEY,
    identificador VARCHAR(200) NOT NULL,
    disco_existente_id BIGINT REFERENCES discos(id) ON DELETE SET NULL,
    marca_propuesta VARCHAR(100) NOT NULL,
    modelo_propuesto VARCHAR(100) NOT NULL,
    numero_serie_propuesto VARCHAR(150),
    terminal_propuesta VARCHAR(150) NOT NULL,
    reportado_por VARCHAR(100) NOT NULL,
    fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE', 'VALIDADO', 'RECHAZADO'))
);

CREATE INDEX IF NOT EXISTS idx_validaciones_identificador_estado_fecha
    ON validaciones_identificador_disco (estado, fecha_registro DESC);

COMMIT;
