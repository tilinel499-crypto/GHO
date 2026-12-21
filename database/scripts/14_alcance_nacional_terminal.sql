BEGIN;

ALTER TABLE terminales
    ADD COLUMN IF NOT EXISTS codigo VARCHAR(10);

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS terminal_id BIGINT;

ALTER TABLE unidades
    ADD COLUMN IF NOT EXISTS terminal_id BIGINT;

ALTER TABLE discos
    ADD COLUMN IF NOT EXISTS terminal_actual_id BIGINT,
    ADD COLUMN IF NOT EXISTS terminal_nombre VARCHAR(150),
    ADD COLUMN IF NOT EXISTS unidad_actual_id BIGINT,
    ADD COLUMN IF NOT EXISTS unidad_clave VARCHAR(50);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_usuarios_terminal'
          AND conrelid = 'usuarios'::regclass
    ) THEN
        ALTER TABLE usuarios
            ADD CONSTRAINT fk_usuarios_terminal
            FOREIGN KEY (terminal_id) REFERENCES terminales(id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_unidades_terminal'
          AND conrelid = 'unidades'::regclass
    ) THEN
        ALTER TABLE unidades
            ADD CONSTRAINT fk_unidades_terminal
            FOREIGN KEY (terminal_id) REFERENCES terminales(id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_discos_terminal_actual'
          AND conrelid = 'discos'::regclass
    ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT fk_discos_terminal_actual
            FOREIGN KEY (terminal_actual_id) REFERENCES terminales(id);
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_discos_unidad_actual'
          AND conrelid = 'discos'::regclass
    ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT fk_discos_unidad_actual
            FOREIGN KEY (unidad_actual_id) REFERENCES unidades(id);
    END IF;

    ALTER TABLE discos DROP CONSTRAINT IF EXISTS ck_discos_terminal_propietaria;
END $$;

UPDATE discos disk
SET terminal_actual_id = unit.terminal_id
FROM unidades unit
WHERE disk.terminal_actual_id IS NULL
  AND disk.unidad_actual_id = unit.id;

UPDATE discos disk
SET terminal_actual_id = unit.terminal_id,
    terminal_nombre = terminal.nombre,
    unidad_actual_id = unit.id
FROM unidades unit
JOIN terminales terminal ON terminal.id = unit.terminal_id
WHERE disk.terminal_actual_id IS NULL
  AND disk.unidad_clave IS NOT NULL
  AND lower(btrim(disk.unidad_clave)) = lower(btrim(unit.clave));

UPDATE discos disk
SET terminal_nombre = terminal.nombre
FROM terminales terminal
WHERE disk.terminal_actual_id = terminal.id
  AND disk.terminal_nombre IS NULL;

UPDATE discos disk
SET terminal_propietaria = COALESCE(
        terminal.nombre,
        disk.terminal_nombre,
        disk.terminal_propietaria,
        'Atlacomulco')
FROM terminales terminal
WHERE disk.terminal_actual_id = terminal.id;

UPDATE discos
SET terminal_propietaria = COALESCE(NULLIF(btrim(terminal_propietaria), ''), 'Atlacomulco')
WHERE terminal_propietaria IS NULL OR btrim(terminal_propietaria) = '';

ALTER TABLE discos
    ALTER COLUMN terminal_propietaria SET NOT NULL,
    ALTER COLUMN terminal_propietaria SET DEFAULT 'Atlacomulco';

CREATE INDEX IF NOT EXISTS idx_usuarios_terminal_id
    ON usuarios (terminal_id);
CREATE INDEX IF NOT EXISTS idx_unidades_terminal_id
    ON unidades (terminal_id);
CREATE INDEX IF NOT EXISTS idx_discos_terminal_actual_id
    ON discos (terminal_actual_id);
CREATE INDEX IF NOT EXISTS idx_discos_unidad_actual_id
    ON discos (unidad_actual_id);

COMMIT;
