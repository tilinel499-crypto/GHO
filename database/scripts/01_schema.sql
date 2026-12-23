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

ALTER TABLE terminales ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE terminales ADD COLUMN IF NOT EXISTS fecha_creacion TIMESTAMP;
ALTER TABLE terminales ALTER COLUMN nombre TYPE VARCHAR(150);
UPDATE terminales SET estado = 'ACTIVA' WHERE estado IS NULL;
ALTER TABLE terminales ALTER COLUMN estado SET NOT NULL;
UPDATE terminales SET fecha_creacion = CURRENT_TIMESTAMP WHERE fecha_creacion IS NULL;
ALTER TABLE terminales ALTER COLUMN fecha_creacion SET NOT NULL;

CREATE TABLE IF NOT EXISTS unidades (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(120),
    estado VARCHAR(50) DEFAULT 'ACTIVA',
    terminal_id INT REFERENCES terminales(id)
);

ALTER TABLE unidades ADD COLUMN IF NOT EXISTS activo BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE unidades ADD COLUMN IF NOT EXISTS fecha_creacion TIMESTAMP;
ALTER TABLE unidades ALTER COLUMN nombre TYPE VARCHAR(150);
UPDATE unidades SET nombre = clave WHERE nombre IS NULL OR BTRIM(nombre) = '';
UPDATE unidades SET estado = 'ACTIVA' WHERE estado IS NULL;
ALTER TABLE unidades ALTER COLUMN nombre SET NOT NULL;
ALTER TABLE unidades ALTER COLUMN estado SET NOT NULL;
UPDATE unidades SET fecha_creacion = CURRENT_TIMESTAMP WHERE fecha_creacion IS NULL;
ALTER TABLE unidades ALTER COLUMN fecha_creacion SET NOT NULL;

CREATE TABLE IF NOT EXISTS discos (
    id SERIAL PRIMARY KEY,
    clave VARCHAR(50) NOT NULL UNIQUE,
    estado VARCHAR(50) DEFAULT 'ACTIVO',
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    unidad_id INT REFERENCES unidades(id)
);

ALTER TABLE discos ADD COLUMN IF NOT EXISTS numero_serie VARCHAR(150);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS capacidad_gb INT;
ALTER TABLE discos ADD COLUMN IF NOT EXISTS marca VARCHAR(100);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS modelo VARCHAR(100);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS grabador VARCHAR(80);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS bahia VARCHAR(40);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS tipo_disco VARCHAR(10) NOT NULL DEFAULT 'HDD';
ALTER TABLE discos ADD COLUMN IF NOT EXISTS grabador_id BIGINT;
ALTER TABLE discos ADD COLUMN IF NOT EXISTS ubicacion_resguardo VARCHAR(150);

DO $$
BEGIN
    IF to_regclass('public.grabadores') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint
           WHERE conname = 'fk_discos_grabador'
             AND conrelid = 'discos'::regclass
       ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT fk_discos_grabador
            FOREIGN KEY (grabador_id) REFERENCES grabadores(id);
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_discos_tipo_disco'
          AND conrelid = 'discos'::regclass
    ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT ck_discos_tipo_disco
            CHECK (tipo_disco IN ('HDD', 'SSD'));
    END IF;
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'ck_discos_bahia_grabador'
          AND conrelid = 'discos'::regclass
    ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT ck_discos_bahia_grabador
            CHECK (grabador_id IS NULL OR bahia ~ '^[1-9][0-9]*$');
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'uk_discos_grabador_bahia'
          AND conrelid = 'discos'::regclass
    ) THEN
        ALTER TABLE discos
            ADD CONSTRAINT uk_discos_grabador_bahia
            UNIQUE (grabador_id, bahia);
    END IF;
END $$;

ALTER TABLE discos ADD COLUMN IF NOT EXISTS eliminado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE discos ADD COLUMN IF NOT EXISTS fecha_eliminacion TIMESTAMP;
ALTER TABLE discos ADD COLUMN IF NOT EXISTS eliminado_por VARCHAR(100);
ALTER TABLE discos ADD COLUMN IF NOT EXISTS motivo_eliminacion VARCHAR(500);

CREATE TABLE IF NOT EXISTS eventos_operativos (
    id BIGSERIAL PRIMARY KEY,
    entidad_tipo VARCHAR(40) NOT NULL,
    entidad_id VARCHAR(100) NOT NULL,
    accion VARCHAR(80) NOT NULL,
    usuario VARCHAR(100) NOT NULL,
    valor_anterior VARCHAR(500),
    valor_nuevo VARCHAR(500),
    nota VARCHAR(1000),
    fecha TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_evento_entidad_fecha
    ON eventos_operativos (entidad_tipo, entidad_id, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_evento_fecha
    ON eventos_operativos (fecha DESC);

CREATE TABLE IF NOT EXISTS movimientos_activos (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    unidad_id BIGINT REFERENCES unidades(id),
    tipo VARCHAR(30) NOT NULL,
    antes VARCHAR(500) NOT NULL,
    despues VARCHAR(500) NOT NULL,
    responsable VARCHAR(100) NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    fecha DATE NOT NULL
);

ALTER TABLE movimientos_activos
    ADD COLUMN IF NOT EXISTS unidad_id BIGINT REFERENCES unidades(id);

CREATE INDEX IF NOT EXISTS idx_movimiento_disco_fecha
    ON movimientos_activos (disco_id, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_movimiento_unidad_fecha
    ON movimientos_activos (unidad_id, fecha DESC);

CREATE TABLE IF NOT EXISTS versiones_disco (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    snapshot_json TEXT NOT NULL,
    usuario VARCHAR(100) NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    fecha TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_versiones_disco_fecha
    ON versiones_disco (disco_id, fecha DESC);

CREATE TABLE IF NOT EXISTS preferencias_usuario (
    id BIGSERIAL PRIMARY KEY,
    usuario VARCHAR(100) NOT NULL,
    tipo VARCHAR(30) NOT NULL,
    clave VARCHAR(120) NOT NULL,
    valor TEXT NOT NULL,
    actualizado TIMESTAMP NOT NULL,
    CONSTRAINT uk_preferencia_usuario_tipo_clave UNIQUE (usuario, tipo, clave)
);

CREATE TABLE IF NOT EXISTS comentarios_operativos (
    id BIGSERIAL PRIMARY KEY,
    tipo_objetivo VARCHAR(40) NOT NULL,
    id_objetivo VARCHAR(100) NOT NULL,
    usuario VARCHAR(100) NOT NULL,
    contenido VARCHAR(5000) NOT NULL,
    fecha TIMESTAMP NOT NULL,
    comentario_padre_id BIGINT REFERENCES comentarios_operativos(id),
    importante BOOLEAN NOT NULL DEFAULT FALSE,
    privado BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE comentarios_operativos ADD COLUMN IF NOT EXISTS comentario_padre_id BIGINT REFERENCES comentarios_operativos(id);
ALTER TABLE comentarios_operativos ADD COLUMN IF NOT EXISTS importante BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE comentarios_operativos ADD COLUMN IF NOT EXISTS privado BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_comentario_objetivo_fecha
    ON comentarios_operativos (tipo_objetivo, id_objetivo, fecha DESC);

CREATE TABLE IF NOT EXISTS notificaciones_mencion (
    id BIGSERIAL PRIMARY KEY,
    destinatario VARCHAR(100) NOT NULL,
    comentario_id BIGINT NOT NULL REFERENCES comentarios_operativos(id),
    tipo_objetivo VARCHAR(40) NOT NULL,
    id_objetivo VARCHAR(100) NOT NULL,
    autor VARCHAR(100) NOT NULL,
    resumen VARCHAR(240) NOT NULL,
    fecha TIMESTAMP NOT NULL,
    leida BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX IF NOT EXISTS idx_notificacion_destinatario_fecha
    ON notificaciones_mencion (destinatario, fecha DESC);

CREATE TABLE IF NOT EXISTS notificaciones_operativas (
    id BIGSERIAL PRIMARY KEY,
    destinatario VARCHAR(100) NOT NULL,
    evento_id BIGINT NOT NULL REFERENCES eventos_operativos(id),
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    clave VARCHAR(50) NOT NULL,
    terminal VARCHAR(150) NOT NULL,
    autor VARCHAR(100) NOT NULL,
    fecha TIMESTAMP NOT NULL,
    leida BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uk_notificacion_operativa_evento_destinatario UNIQUE (destinatario, evento_id)
);

CREATE INDEX IF NOT EXISTS idx_notificacion_operativa_destinatario_fecha
    ON notificaciones_operativas (destinatario, fecha DESC);

CREATE TABLE IF NOT EXISTS solicitudes_soporte (
    id BIGSERIAL PRIMARY KEY,
    tipo VARCHAR(40) NOT NULL,
    titulo VARCHAR(180) NOT NULL,
    descripcion VARCHAR(5000) NOT NULL,
    prioridad VARCHAR(30) NOT NULL,
    estado VARCHAR(40) NOT NULL,
    solicitante VARCHAR(100) NOT NULL,
    aprobador VARCHAR(100),
    responsable VARCHAR(100),
    nota_decision VARCHAR(1000),
    orden_trabajo_id BIGINT,
    fecha_vencimiento DATE,
    fecha_decision TIMESTAMP,
    fecha_creacion TIMESTAMP NOT NULL,
    fecha_actualizacion TIMESTAMP NOT NULL,
    disco_id BIGINT REFERENCES discos(id)
);

CREATE INDEX IF NOT EXISTS idx_solicitud_estado_fecha
    ON solicitudes_soporte (estado, fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_solicitud_solicitante_fecha
    ON solicitudes_soporte (solicitante, fecha_creacion DESC);

CREATE TABLE IF NOT EXISTS proyectos_internos (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(180) NOT NULL,
    objetivo VARCHAR(3000),
    responsable VARCHAR(100) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    fecha_inicio DATE,
    fecha_limite DATE,
    fecha_creacion TIMESTAMP NOT NULL,
    fecha_actualizacion TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_proyecto_estado_fecha
    ON proyectos_internos (estado, fecha_inicio);

CREATE TABLE IF NOT EXISTS tareas_proyecto (
    id BIGSERIAL PRIMARY KEY,
    proyecto_id BIGINT NOT NULL REFERENCES proyectos_internos(id),
    tarea_padre_id BIGINT REFERENCES tareas_proyecto(id),
    orden_trabajo_id BIGINT UNIQUE,
    titulo VARCHAR(180) NOT NULL,
    descripcion VARCHAR(3000),
    responsable VARCHAR(100) NOT NULL,
    prioridad VARCHAR(30) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    fecha_limite DATE,
    fecha_creacion TIMESTAMP NOT NULL,
    fecha_actualizacion TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tarea_proyecto_estado
    ON tareas_proyecto (proyecto_id, estado);

CREATE INDEX IF NOT EXISTS idx_tarea_padre
    ON tareas_proyecto (tarea_padre_id);

CREATE TABLE IF NOT EXISTS dependencias_tarea_proyecto (
    id BIGSERIAL PRIMARY KEY,
    tarea_id BIGINT NOT NULL REFERENCES tareas_proyecto(id) ON DELETE CASCADE,
    prerrequisito_id BIGINT NOT NULL REFERENCES tareas_proyecto(id),
    CONSTRAINT uk_tarea_prerrequisito UNIQUE (tarea_id, prerrequisito_id),
    CONSTRAINT ck_tarea_dependencia_distinta CHECK (tarea_id <> prerrequisito_id)
);

CREATE INDEX IF NOT EXISTS idx_dependencia_tarea
    ON dependencias_tarea_proyecto (tarea_id);

CREATE INDEX IF NOT EXISTS idx_dependencia_prerrequisito
    ON dependencias_tarea_proyecto (prerrequisito_id);

CREATE TABLE IF NOT EXISTS reportes_semanales_inventario (
    id BIGSERIAL PRIMARY KEY,
    semana_inicio DATE NOT NULL UNIQUE,
    generado_en TIMESTAMP NOT NULL,
    cantidad_discos INT NOT NULL,
    contenido_csv TEXT NOT NULL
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
    nota_salida VARCHAR(1000),
    checklist VARCHAR(255)
);

ALTER TABLE recepciones_discos ADD COLUMN IF NOT EXISTS checklist VARCHAR(255);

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

CREATE OR REPLACE FUNCTION impedir_modificacion_eventos_operativos()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'Los eventos operativos son de solo inserción.';
END;
$$;

DROP TRIGGER IF EXISTS trg_eventos_operativos_inmutables ON eventos_operativos;
CREATE TRIGGER trg_eventos_operativos_inmutables
    BEFORE UPDATE OR DELETE ON eventos_operativos
    FOR EACH ROW EXECUTE FUNCTION impedir_modificacion_eventos_operativos();

DROP TRIGGER IF EXISTS trg_eventos_operativos_no_truncate ON eventos_operativos;
CREATE TRIGGER trg_eventos_operativos_no_truncate
    BEFORE TRUNCATE ON eventos_operativos
    FOR EACH STATEMENT EXECUTE FUNCTION impedir_modificacion_eventos_operativos();

CREATE TABLE IF NOT EXISTS operaciones_diarias_tecnicas (
    id BIGSERIAL PRIMARY KEY,
    unidad_id BIGINT NOT NULL REFERENCES unidades(id),
    bandeja_id BIGINT,
    disco_baja_id BIGINT NOT NULL REFERENCES discos(id),
    disco_sube_id BIGINT NOT NULL REFERENCES discos(id),
    observacion VARCHAR(40) NOT NULL,
    detalle_observacion VARCHAR(500),
    ubicacion_resguardo VARCHAR(150),
    responsable VARCHAR(100) NOT NULL,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT ck_operacion_discos_distintos
        CHECK (disco_baja_id <> disco_sube_id),
    CONSTRAINT ck_operacion_observacion
        CHECK (observacion IN (
            'INSTALACION_NORMAL',
            'REEMPLAZO_POR_FALLA',
            'MANTENIMIENTO_PREVENTIVO',
            'MANTENIMIENTO_CORRECTIVO',
            'OTRA'
        )),
    CONSTRAINT ck_operacion_otra_detalle
        CHECK (
            (observacion = 'OTRA' AND NULLIF(BTRIM(detalle_observacion), '') IS NOT NULL)
            OR (observacion <> 'OTRA' AND detalle_observacion IS NULL)
        )
);

CREATE TABLE IF NOT EXISTS intervenciones_tecnicas (
    id BIGSERIAL PRIMARY KEY,
    unidad_id BIGINT NOT NULL REFERENCES unidades(id),
    bandeja_id BIGINT,
    disco_retirado_id BIGINT REFERENCES discos(id),
    disco_instalado_id BIGINT REFERENCES discos(id),
    tecnico VARCHAR(100) NOT NULL,
    actividad VARCHAR(60) NOT NULL,
    motivo VARCHAR(500) NOT NULL,
    observaciones VARCHAR(5000),
    resultado VARCHAR(40) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    fecha_inicio TIMESTAMP NOT NULL,
    fecha_fin TIMESTAMP,
    fecha_sincronizacion TIMESTAMP,
    clave_sincronizacion VARCHAR(80) UNIQUE,
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_intervencion_unidad_fecha
    ON intervenciones_tecnicas (unidad_id, fecha_inicio DESC);

CREATE INDEX IF NOT EXISTS idx_intervencion_estado_fecha
    ON intervenciones_tecnicas (estado, fecha_inicio DESC);


CREATE INDEX IF NOT EXISTS idx_operacion_diaria_unidad_fecha
    ON operaciones_diarias_tecnicas (unidad_id, fecha DESC);

CREATE INDEX IF NOT EXISTS idx_operacion_diaria_fecha
    ON operaciones_diarias_tecnicas (fecha DESC);

CREATE TABLE IF NOT EXISTS inspecciones_fisicas (
    id BIGSERIAL PRIMARY KEY,
    unidad_id BIGINT NOT NULL REFERENCES unidades(id),
    disco_id BIGINT REFERENCES discos(id),
    bandeja_id BIGINT,
    autor VARCHAR(100) NOT NULL,
    resultado VARCHAR(30) NOT NULL,
    estado_disco VARCHAR(20) NOT NULL,
    estado_bandeja VARCHAR(20) NOT NULL,
    estado_conexiones VARCHAR(20) NOT NULL,
    estado_grabador VARCHAR(20) NOT NULL,
    estado_identificacion VARCHAR(20) NOT NULL,
    observaciones VARCHAR(1500),
    fecha_creacion TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_inspeccion_autor_fecha
    ON inspecciones_fisicas (autor, fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_inspeccion_unidad_fecha
    ON inspecciones_fisicas (unidad_id, fecha_creacion DESC);

CREATE TABLE IF NOT EXISTS solicitudes_correccion_operacion (
    id BIGSERIAL PRIMARY KEY,
    operacion_id BIGINT NOT NULL REFERENCES operaciones_diarias_tecnicas(id),
    motivo VARCHAR(2000) NOT NULL,
    correccion_propuesta VARCHAR(2000) NOT NULL,
    estado VARCHAR(30) NOT NULL,
    solicitante VARCHAR(100) NOT NULL,
    aprobador VARCHAR(100),
    nota_decision VARCHAR(1000),
    fecha_decision TIMESTAMP,
    fecha_creacion TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_correccion_estado_fecha
    ON solicitudes_correccion_operacion (estado, fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_correccion_solicitante_fecha
    ON solicitudes_correccion_operacion (solicitante, fecha_creacion DESC);

CREATE TABLE IF NOT EXISTS revisiones (
    id SERIAL PRIMARY KEY,
    disco_id INT REFERENCES discos(id),
    fecha_programada TIMESTAMP,
    fecha_revision TIMESTAMP,
    estado VARCHAR(50) DEFAULT 'PENDIENTE',
    observaciones TEXT
);

CREATE TABLE IF NOT EXISTS metadatos_grabacion (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    unidad_id BIGINT REFERENCES unidades(id),
    revision_id BIGINT REFERENCES revisiones(id),
    fecha_inicio TIMESTAMP,
    fecha_fin TIMESTAMP,
    camaras_detectadas INT NOT NULL DEFAULT 0,
    espacio_ocupado_gb NUMERIC(12,2),
    espacio_disponible_gb NUMERIC(12,2),
    fecha_consulta TIMESTAMP NOT NULL,
    estado_grabacion VARCHAR(40) NOT NULL,
    observaciones VARCHAR(5000),
    responsable VARCHAR(100) NOT NULL,
    CONSTRAINT ck_metadato_estado_grabacion CHECK (
        estado_grabacion IN (
            'DISPONIBLE',
            'INCOMPLETA',
            'SIN_GRABACIONES',
            'NO_VERIFICADA'
        )
    )
);

CREATE INDEX IF NOT EXISTS idx_metadato_disco_consulta
    ON metadatos_grabacion (disco_id, fecha_consulta DESC);

CREATE INDEX IF NOT EXISTS idx_metadato_unidad_consulta
    ON metadatos_grabacion (unidad_id, fecha_consulta DESC);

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

CREATE TABLE IF NOT EXISTS registros_captura_qr (
    id BIGSERIAL PRIMARY KEY,
    disco_id BIGINT NOT NULL REFERENCES discos(id),
    numero_unidad VARCHAR(20) NOT NULL,
    terminal_origen VARCHAR(100) NOT NULL,
    destino VARCHAR(180) NOT NULL,
    nombre_chofer VARCHAR(120) NOT NULL,
    tiene_incidencia BOOLEAN NOT NULL DEFAULT FALSE,
    atendio_revision BOOLEAN NOT NULL DEFAULT FALSE,
    tipo_incidencia VARCHAR(100),
    descripcion_incidencia VARCHAR(500),
    incidencia_id BIGINT,
    capturado_por VARCHAR(100) NOT NULL,
    fecha_registro TIMESTAMP NOT NULL
);

ALTER TABLE registros_captura_qr
    ADD COLUMN IF NOT EXISTS atendio_revision BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_captura_qr_disco_fecha
    ON registros_captura_qr (disco_id, fecha_registro DESC);

DO $$
BEGIN
    IF to_regclass('public.incidencias') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint WHERE conname = 'fk_captura_qr_incidencia'
       ) THEN
        ALTER TABLE registros_captura_qr
            ADD CONSTRAINT fk_captura_qr_incidencia
            FOREIGN KEY (incidencia_id) REFERENCES incidencias(id);
    END IF;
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

ALTER TABLE discos ADD COLUMN IF NOT EXISTS terminal_propietaria VARCHAR(150);
UPDATE discos
SET terminal_propietaria = 'Atlacomulco'
WHERE terminal_propietaria IS NULL;

ALTER TABLE discos
    ALTER COLUMN terminal_propietaria SET DEFAULT 'Atlacomulco';

ALTER TABLE discos
    ALTER COLUMN terminal_propietaria SET NOT NULL;
