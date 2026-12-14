BEGIN;

DO $$
BEGIN
    IF to_regclass('public.operaciones_diarias_tecnicas') IS NULL THEN
        RAISE EXCEPTION 'La tabla operaciones_diarias_tecnicas debe existir antes de aplicar esta migración';
    END IF;
    IF to_regclass('public.bandejas') IS NULL THEN
        RAISE EXCEPTION 'La tabla bandejas debe existir antes de aplicar esta migración';
    END IF;
END $$;

ALTER TABLE operaciones_diarias_tecnicas
    ADD COLUMN IF NOT EXISTS bandeja_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_operacion_diaria_bandeja'
          AND conrelid = 'operaciones_diarias_tecnicas'::regclass
    ) THEN
        ALTER TABLE operaciones_diarias_tecnicas
            ADD CONSTRAINT fk_operacion_diaria_bandeja
            FOREIGN KEY (bandeja_id) REFERENCES bandejas(id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_operacion_diaria_bandeja_fecha
    ON operaciones_diarias_tecnicas (bandeja_id, fecha DESC);

COMMIT;
