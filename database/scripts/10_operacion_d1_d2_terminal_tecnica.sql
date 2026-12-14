BEGIN;

DO $$
BEGIN
    IF to_regclass('public.usuarios') IS NULL
       OR to_regclass('public.terminales') IS NULL THEN
        RAISE EXCEPTION 'Las tablas usuarios y terminales deben existir antes de aplicar esta migración';
    END IF;
    IF to_regclass('public.operaciones_diarias_tecnicas') IS NULL
       OR to_regclass('public.discos') IS NULL
       OR to_regclass('public.bandejas') IS NULL THEN
        RAISE EXCEPTION 'Aplica primero el esquema de operación diaria, discos y bandejas';
    END IF;
END $$;

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS terminal_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_usuarios_terminal'
          AND conrelid = 'usuarios'::regclass
    ) THEN
        ALTER TABLE usuarios
            ADD CONSTRAINT fk_usuarios_terminal
            FOREIGN KEY (terminal_id) REFERENCES terminales(id);
    END IF;
END $$;

ALTER TABLE operaciones_diarias_tecnicas
    ADD COLUMN IF NOT EXISTS posicion_disco VARCHAR(20),
    ADD COLUMN IF NOT EXISTS chofer VARCHAR(150),
    ADD COLUMN IF NOT EXISTS destino VARCHAR(150),
    ADD COLUMN IF NOT EXISTS estado_disco_baja VARCHAR(50),
    ADD COLUMN IF NOT EXISTS estado_disco_sube VARCHAR(50);

UPDATE operaciones_diarias_tecnicas operation
SET posicion_disco = CASE
        WHEN UPPER(BTRIM(tray.posicion)) IN ('D1', 'D01') THEN 'D1'
        WHEN UPPER(BTRIM(tray.posicion)) IN ('D2', 'D02') THEN 'D2'
        ELSE 'SIN_REGISTRO'
    END
FROM bandejas tray
WHERE operation.bandeja_id = tray.id
  AND operation.posicion_disco IS NULL;

UPDATE operaciones_diarias_tecnicas
SET posicion_disco = COALESCE(posicion_disco, 'SIN_REGISTRO'),
    chofer = COALESCE(chofer, 'Sin registrar'),
    destino = COALESCE(destino, 'Sin registrar');

UPDATE operaciones_diarias_tecnicas operation
SET estado_disco_baja = COALESCE(disk.estado, 'Sin registro')
FROM discos disk
WHERE operation.disco_baja_id = disk.id
  AND operation.estado_disco_baja IS NULL;

UPDATE operaciones_diarias_tecnicas operation
SET estado_disco_sube = COALESCE(disk.estado, 'Sin registro')
FROM discos disk
WHERE operation.disco_sube_id = disk.id
  AND operation.estado_disco_sube IS NULL;

UPDATE operaciones_diarias_tecnicas
SET estado_disco_baja = COALESCE(estado_disco_baja, 'Sin registro'),
    estado_disco_sube = COALESCE(estado_disco_sube, 'Sin registro');

ALTER TABLE operaciones_diarias_tecnicas
    ALTER COLUMN posicion_disco SET NOT NULL,
    ALTER COLUMN chofer SET NOT NULL,
    ALTER COLUMN destino SET NOT NULL,
    ALTER COLUMN estado_disco_baja SET NOT NULL,
    ALTER COLUMN estado_disco_sube SET NOT NULL;

COMMIT;
