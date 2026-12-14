CREATE TABLE IF NOT EXISTS politicas_mantenimiento_preventivo (
    id BIGINT PRIMARY KEY,
    temperatura_maxima_c INTEGER,
    sectores_danados_desde INTEGER,
    horas_uso_desde BIGINT,
    activo BOOLEAN NOT NULL DEFAULT FALSE,
    actualizado_por VARCHAR(100),
    fecha_actualizacion TIMESTAMP,
    CONSTRAINT chk_preventivo_temperatura CHECK (
        temperatura_maxima_c IS NULL OR temperatura_maxima_c BETWEEN 1 AND 120
    ),
    CONSTRAINT chk_preventivo_sectores CHECK (
        sectores_danados_desde IS NULL OR sectores_danados_desde >= 1
    ),
    CONSTRAINT chk_preventivo_horas CHECK (
        horas_uso_desde IS NULL OR horas_uso_desde >= 1
    ),
    CONSTRAINT chk_preventivo_activo_completo CHECK (
        NOT activo OR (
            temperatura_maxima_c IS NOT NULL
            AND sectores_danados_desde IS NOT NULL
            AND horas_uso_desde IS NOT NULL
        )
    )
);
