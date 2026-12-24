BEGIN;

CREATE TABLE IF NOT EXISTS solicitudes_traslado_disco (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    terminal_origen_id BIGINT NOT NULL REFERENCES terminales(id),
    terminal_destino_id BIGINT NOT NULL REFERENCES terminales(id),
    unidad_destino_id BIGINT REFERENCES unidades(id),
    dvr_destino VARCHAR(80),
    rack_destino VARCHAR(80),
    bahia_destino VARCHAR(40),
    motivo VARCHAR(500) NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE', 'APROBADA', 'RECHAZADA')),
    solicitado_por VARCHAR(100) NOT NULL,
    fecha_solicitud TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revisado_por VARCHAR(100),
    fecha_revision TIMESTAMP,
    nota_revision VARCHAR(500),
    movimiento_id BIGINT REFERENCES movimientos_activos(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_traslado_disco_pendiente
    ON solicitudes_traslado_disco (disco_id)
    WHERE estado = 'PENDIENTE';

CREATE INDEX IF NOT EXISTS idx_traslado_disco_destino_estado
    ON solicitudes_traslado_disco (terminal_destino_id, estado, fecha_solicitud DESC);

CREATE INDEX IF NOT EXISTS idx_traslado_disco_solicitante
    ON solicitudes_traslado_disco (solicitado_por, fecha_solicitud DESC);

ALTER TABLE registros_captura_qr
    ADD COLUMN IF NOT EXISTS clave_sincronizacion VARCHAR(36);

CREATE UNIQUE INDEX IF NOT EXISTS uk_registros_captura_qr_clave_sincronizacion
    ON registros_captura_qr (clave_sincronizacion)
    WHERE clave_sincronizacion IS NOT NULL;

COMMIT;
