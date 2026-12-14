BEGIN;

DO $$
BEGIN
    IF to_regclass('public.discos') IS NULL
       OR to_regclass('public.operaciones_diarias_tecnicas') IS NULL THEN
        RAISE EXCEPTION 'Las tablas discos y operaciones_diarias_tecnicas deben existir antes de aplicar esta migración';
    END IF;
END $$;

ALTER TABLE discos
    ADD COLUMN IF NOT EXISTS ubicacion_resguardo VARCHAR(150);

ALTER TABLE operaciones_diarias_tecnicas
    ADD COLUMN IF NOT EXISTS ubicacion_resguardo VARCHAR(150);

COMMIT;
