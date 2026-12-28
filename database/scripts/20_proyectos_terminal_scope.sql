ALTER TABLE proyectos_internos
    ADD COLUMN IF NOT EXISTS terminal_id BIGINT;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'fk_proyectos_internos_terminal'
          AND conrelid = 'proyectos_internos'::regclass
    ) THEN
        ALTER TABLE proyectos_internos
            ADD CONSTRAINT fk_proyectos_internos_terminal
            FOREIGN KEY (terminal_id) REFERENCES terminales(id);
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_proyecto_terminal
    ON proyectos_internos (terminal_id);
