BEGIN;

ALTER TABLE terminales
    ADD COLUMN IF NOT EXISTS codigo VARCHAR(10);

CREATE UNIQUE INDEX IF NOT EXISTS uk_terminales_codigo
    ON terminales (UPPER(codigo))
    WHERE codigo IS NOT NULL;

DO $$
BEGIN
    IF to_regclass('public.grabadores') IS NULL THEN
        RAISE EXCEPTION 'La tabla grabadores debe existir antes de aplicar esta migración';
    END IF;
END $$;

ALTER TABLE grabadores
    ADD COLUMN IF NOT EXISTS unidad_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_grabadores_unidad'
          AND conrelid = 'grabadores'::regclass
    ) THEN
        ALTER TABLE grabadores
            ADD CONSTRAINT fk_grabadores_unidad
            FOREIGN KEY (unidad_id) REFERENCES unidades(id);
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS uk_grabadores_unidad_id
    ON grabadores (unidad_id)
    WHERE unidad_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS bandejas (
    id BIGSERIAL PRIMARY KEY,
    grabador_id BIGINT NOT NULL REFERENCES grabadores(id),
    posicion VARCHAR(20) NOT NULL,
    codigo_qr VARCHAR(100) NOT NULL UNIQUE,
    activa BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uk_bandejas_grabador_posicion UNIQUE (grabador_id, posicion)
);

CREATE TABLE IF NOT EXISTS asignaciones_disco_actuales (
    id BIGSERIAL PRIMARY KEY,
    bandeja_id BIGINT NOT NULL UNIQUE REFERENCES bandejas(id),
    disco_id BIGINT NOT NULL UNIQUE REFERENCES discos(id),
    fecha_asignacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Existing disk locations and operational history are intentionally not backfilled.
-- Reconcile unit, recorder, and bay data before creating current tray assignments.

COMMIT;
