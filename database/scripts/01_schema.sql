CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS usuarios (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    activo BOOLEAN DEFAULT TRUE,
    rol_id INT REFERENCES roles(id)
);

CREATE TABLE IF NOT EXISTS terminales (
    id SERIAL PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    ubicacion VARCHAR(200),
    estado VARCHAR(50) DEFAULT 'ACTIVA'
);

CREATE TABLE IF NOT EXISTS unidades (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(120),
    estado VARCHAR(50) DEFAULT 'ACTIVA',
    terminal_id INT REFERENCES terminales(id)
);

CREATE TABLE IF NOT EXISTS discos (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(50) NOT NULL UNIQUE,
    estado VARCHAR(50) DEFAULT 'ACTIVO',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    unidad_id INT REFERENCES unidades(id)
);

CREATE TABLE IF NOT EXISTS recepciones_discos (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    terminal VARCHAR(120) NOT NULL,
    recibido_por VARCHAR(100) NOT NULL,
    condicion_llegada VARCHAR(500) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    fecha_recepcion TIMESTAMP NOT NULL,
    fecha_salida TIMESTAMP,
    nota_salida VARCHAR(1000)
);

CREATE INDEX IF NOT EXISTS idx_recepcion_disco_estado
    ON recepciones_discos (disco_id, estado);

CREATE UNIQUE INDEX IF NOT EXISTS idx_recepcion_disco_activa
    ON recepciones_discos (disco_id)
    WHERE estado IN ('Recibido', 'En revisión');

DO $$
BEGIN
    IF to_regclass('public.ordenes_trabajo') IS NOT NULL THEN
        ALTER TABLE ordenes_trabajo ADD COLUMN IF NOT EXISTS fecha_inicio TIMESTAMP;
        ALTER TABLE ordenes_trabajo ADD COLUMN IF NOT EXISTS incidencia_id BIGINT;
        ALTER TABLE ordenes_trabajo ADD COLUMN IF NOT EXISTS actividades TEXT;
        ALTER TABLE ordenes_trabajo ADD COLUMN IF NOT EXISTS materiales TEXT;
        ALTER TABLE ordenes_trabajo ADD COLUMN IF NOT EXISTS resultado_operativo VARCHAR(40);
    END IF;
END $$;

CREATE TABLE IF NOT EXISTS revisiones (
    id SERIAL PRIMARY KEY,
    disco_id INT REFERENCES discos(id),
    fecha_programada TIMESTAMP,
    fecha_revision TIMESTAMP,
    estado VARCHAR(50) DEFAULT 'PENDIENTE',
    observaciones TEXT
);

CREATE TABLE IF NOT EXISTS alertas (
    id SERIAL PRIMARY KEY,
    disco_id INT REFERENCES discos(id),
    tipo VARCHAR(80) NOT NULL,
    descripcion TEXT,
    nivel VARCHAR(30) DEFAULT 'INFO',
    fecha_creacion TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    resuelta BOOLEAN DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS archivos_evidencia (
    id BIGSERIAL PRIMARY KEY,
    tipo_objetivo VARCHAR(40) NOT NULL,
    id_objetivo VARCHAR(100) NOT NULL,
    nombre_original VARCHAR(255) NOT NULL,
    nombre_almacenado VARCHAR(80) NOT NULL UNIQUE,
    tipo_contenido VARCHAR(80) NOT NULL,
    tamano BIGINT NOT NULL,
    usuario VARCHAR(100) NOT NULL,
    fecha_creacion TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evidencia_objetivo_fecha
    ON archivos_evidencia (tipo_objetivo, id_objetivo, fecha_creacion);

CREATE TABLE IF NOT EXISTS politicas_inventario (
    id BIGSERIAL PRIMARY KEY,
    ubicacion VARCHAR(180) NOT NULL UNIQUE,
    stock_minimo INT NOT NULL,
    stock_maximo INT NOT NULL,
    punto_reorden INT NOT NULL
);

CREATE TABLE IF NOT EXISTS reservas_inventario (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    destino VARCHAR(180) NOT NULL,
    responsable VARCHAR(100) NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    estado VARCHAR(20) NOT NULL,
    fecha_reserva TIMESTAMP NOT NULL,
    fecha_vencimiento DATE,
    fecha_liberacion TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reserva_disco_estado
    ON reservas_inventario (disco_id, estado);

CREATE INDEX IF NOT EXISTS idx_reserva_estado_fecha
    ON reservas_inventario (estado, fecha_reserva);

DO $$
BEGIN
    IF to_regclass('public.incidencias') IS NOT NULL THEN
        ALTER TABLE incidencias ALTER COLUMN sla_horas DROP NOT NULL;
        ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS sintoma_observado VARCHAR(1000);
        ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS causa_analisis VARCHAR(1000);
        ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS estado_causa VARCHAR(20) NOT NULL DEFAULT 'NO_EVALUADA';
        ALTER TABLE incidencias ADD COLUMN IF NOT EXISTS accion_correctiva VARCHAR(1000);
    END IF;
    IF to_regclass('public.ordenes_trabajo') IS NOT NULL THEN
        ALTER TABLE ordenes_trabajo ALTER COLUMN vencimiento DROP NOT NULL;
    END IF;
END $$;
