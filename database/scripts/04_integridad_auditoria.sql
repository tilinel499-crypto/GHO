ALTER TABLE eventos_operativos
    ADD COLUMN IF NOT EXISTS ip_origen VARCHAR(64);

ALTER TABLE eventos_operativos
    ADD COLUMN IF NOT EXISTS agente_usuario VARCHAR(500);

CREATE TABLE IF NOT EXISTS casos_integridad (
    id BIGSERIAL PRIMARY KEY,
    huella VARCHAR(64) NOT NULL,
    regla_codigo VARCHAR(60) NOT NULL,
    severidad VARCHAR(20) NOT NULL,
    entidad_tipo VARCHAR(40) NOT NULL,
    entidad_id VARCHAR(100) NOT NULL,
    resumen VARCHAR(500) NOT NULL,
    evidencia TEXT,
    estado VARCHAR(20) NOT NULL DEFAULT 'PENDIENTE',
    fecha_primera_deteccion TIMESTAMP NOT NULL,
    ultima_deteccion TIMESTAMP NOT NULL,
    ocurrencias INTEGER NOT NULL DEFAULT 1,
    resuelto_por VARCHAR(100),
    fecha_resolucion TIMESTAMP,
    nota_resolucion VARCHAR(1000),
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ck_caso_integridad_estado
        CHECK (estado IN ('PENDIENTE', 'EN_REVISION', 'RESUELTO')),
    CONSTRAINT ck_caso_integridad_severidad
        CHECK (severidad IN ('CRITICA', 'ALTA', 'MEDIA'))
);

CREATE INDEX IF NOT EXISTS idx_integridad_estado_fecha
    ON casos_integridad (estado, ultima_deteccion DESC);

CREATE INDEX IF NOT EXISTS idx_integridad_entidad
    ON casos_integridad (entidad_tipo, entidad_id);

CREATE INDEX IF NOT EXISTS idx_integridad_huella_estado
    ON casos_integridad (huella, estado, id DESC);

CREATE TABLE IF NOT EXISTS respaldos_base_datos (
    id BIGSERIAL PRIMARY KEY,
    nombre_archivo VARCHAR(240) NOT NULL UNIQUE,
    base_datos VARCHAR(120) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    tamano_bytes BIGINT,
    sha256 VARCHAR(64),
    creado_por VARCHAR(100) NOT NULL,
    fecha_inicio TIMESTAMP NOT NULL,
    fecha_fin TIMESTAMP,
    fecha_verificacion TIMESTAMP,
    detalle VARCHAR(1000),
    CONSTRAINT ck_respaldo_estado
        CHECK (estado IN ('EN_PROCESO', 'VERIFICADO', 'FALLIDO', 'VERIFICACION_FALLIDA'))
);

CREATE INDEX IF NOT EXISTS idx_respaldo_fecha
    ON respaldos_base_datos (fecha_inicio DESC);

CREATE TABLE IF NOT EXISTS pruebas_restauracion_respaldo (
    id BIGSERIAL PRIMARY KEY,
    respaldo_id BIGINT NOT NULL REFERENCES respaldos_base_datos(id),
    destino VARCHAR(120) NOT NULL,
    resultado VARCHAR(20) NOT NULL,
    evidencia VARCHAR(1000) NOT NULL,
    verificado_por VARCHAR(100) NOT NULL,
    fecha_prueba TIMESTAMP NOT NULL,
    CONSTRAINT ck_prueba_restauracion_resultado
        CHECK (resultado IN ('EXITOSA', 'FALLIDA'))
);

CREATE INDEX IF NOT EXISTS idx_prueba_restauracion_respaldo_fecha
    ON pruebas_restauracion_respaldo (respaldo_id, fecha_prueba DESC);
