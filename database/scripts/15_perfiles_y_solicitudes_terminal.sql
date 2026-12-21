BEGIN;

ALTER TABLE terminales
    ADD COLUMN IF NOT EXISTS logo_path VARCHAR(500);

ALTER TABLE discos
    DROP CONSTRAINT IF EXISTS ck_discos_terminal_propietaria,
    ALTER COLUMN terminal_propietaria DROP DEFAULT;

CREATE TABLE IF NOT EXISTS jefes_terminales (
    usuario_id BIGINT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    terminal_id BIGINT NOT NULL REFERENCES terminales(id) ON DELETE CASCADE,
    PRIMARY KEY (usuario_id, terminal_id)
);

INSERT INTO jefes_terminales (usuario_id, terminal_id)
SELECT id, terminal_id
FROM usuarios
WHERE terminal_id IS NOT NULL
  AND EXISTS (
      SELECT 1
      FROM roles
      WHERE roles.id = usuarios.rol_id
        AND roles.nombre = 'Jefe'
  )
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS solicitudes_terminal (
    id BIGSERIAL PRIMARY KEY,
    solicitante_id BIGINT NOT NULL REFERENCES usuarios(id),
    nombre_terminal VARCHAR(150) NOT NULL,
    codigo_terminal VARCHAR(10) NOT NULL,
    ubicacion VARCHAR(200),
    logo_path VARCHAR(500),
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    fecha_solicitud TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    terminal_aprobada_id BIGINT REFERENCES terminales(id),
    revisada_por VARCHAR(100),
    fecha_revision TIMESTAMP,
    motivo_revision VARCHAR(500)
);

CREATE INDEX IF NOT EXISTS idx_solicitudes_terminal_estado_fecha
    ON solicitudes_terminal (estado, fecha_solicitud DESC);
CREATE INDEX IF NOT EXISTS idx_jefes_terminales_terminal
    ON jefes_terminales (terminal_id);

COMMIT;
