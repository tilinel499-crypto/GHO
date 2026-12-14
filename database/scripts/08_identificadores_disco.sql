BEGIN;

CREATE TABLE IF NOT EXISTS identificadores_disco (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('QR', 'SERIE_FISICA', 'ETIQUETA', 'OTRO')),
    valor_original VARCHAR(200) NOT NULL,
    valor_normalizado VARCHAR(200) NOT NULL,
    principal BOOLEAN NOT NULL DEFAULT FALSE,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    registrado_por VARCHAR(100) NOT NULL,
    CONSTRAINT uk_identificadores_disco_normalizado UNIQUE (valor_normalizado)
);

CREATE INDEX IF NOT EXISTS idx_identificadores_disco_disco
    ON identificadores_disco (disco_id, activo);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM (
            SELECT clave AS valor FROM discos WHERE NULLIF(btrim(clave), '') IS NOT NULL
            UNION ALL
            SELECT numero_serie AS valor FROM discos WHERE NULLIF(btrim(numero_serie), '') IS NOT NULL
        ) valores
        WHERE regexp_replace(upper(btrim(valor)), '[[:space:]_.-]+', '', 'g') = ''
    ) THEN
        RAISE EXCEPTION 'No se pueden migrar identificadores: hay claves o series sin caracteres alfanuméricos.';
    END IF;

    IF EXISTS (
        SELECT valor_normalizado
        FROM (
            SELECT id AS disco_id,
                   regexp_replace(upper(btrim(clave)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
            FROM discos
            WHERE NULLIF(btrim(clave), '') IS NOT NULL
            UNION ALL
            SELECT id AS disco_id,
                   regexp_replace(upper(btrim(numero_serie)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
            FROM discos
            WHERE NULLIF(btrim(numero_serie), '') IS NOT NULL
        ) existentes
        GROUP BY valor_normalizado
        HAVING COUNT(DISTINCT disco_id) > 1
    ) THEN
        RAISE EXCEPTION 'No se pueden migrar identificadores: hay claves o series normalizadas repetidas entre discos.';
    END IF;

    IF EXISTS (
        SELECT 1
        FROM (
            SELECT id AS disco_id,
                   regexp_replace(upper(btrim(clave)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
            FROM discos
            WHERE NULLIF(btrim(clave), '') IS NOT NULL
            UNION ALL
            SELECT id AS disco_id,
                   regexp_replace(upper(btrim(numero_serie)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
            FROM discos
            WHERE NULLIF(btrim(numero_serie), '') IS NOT NULL
        ) existentes
        JOIN identificadores_disco actual USING (valor_normalizado)
        WHERE actual.disco_id <> existentes.disco_id
    ) THEN
        RAISE EXCEPTION 'No se pueden migrar identificadores: un identificador existente ya pertenece a otro disco.';
    END IF;
END $$;

WITH candidatos AS (
    SELECT id AS disco_id, 'QR' AS tipo, clave AS valor_original, TRUE AS principal,
           regexp_replace(upper(btrim(clave)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
    FROM discos
    WHERE NULLIF(btrim(clave), '') IS NOT NULL
    UNION ALL
    SELECT id AS disco_id, 'SERIE_FISICA' AS tipo, numero_serie AS valor_original, FALSE AS principal,
           regexp_replace(upper(btrim(numero_serie)), '[[:space:]_.-]+', '', 'g') AS valor_normalizado
    FROM discos
    WHERE NULLIF(btrim(numero_serie), '') IS NOT NULL
), preferidos AS (
    SELECT DISTINCT ON (valor_normalizado)
           disco_id, tipo, valor_original, principal, valor_normalizado
    FROM candidatos
    ORDER BY valor_normalizado, principal DESC
)
INSERT INTO identificadores_disco (
    disco_id, tipo, valor_original, valor_normalizado, principal, activo, registrado_por
)
SELECT disco_id, tipo, valor_original, valor_normalizado, principal, TRUE, 'MIGRACION'
FROM preferidos
ON CONFLICT (valor_normalizado) DO NOTHING;

COMMIT;
