BEGIN;

CREATE TABLE IF NOT EXISTS refacciones (
    id BIGSERIAL PRIMARY KEY,
    codigo VARCHAR(80) NOT NULL UNIQUE,
    nombre VARCHAR(180) NOT NULL,
    categoria VARCHAR(80) NOT NULL,
    terminal VARCHAR(150) NOT NULL,
    unidad_medida VARCHAR(30) NOT NULL DEFAULT 'pieza',
    proveedor VARCHAR(180),
    stock_actual INT NOT NULL DEFAULT 0 CHECK (stock_actual >= 0),
    stock_minimo INT NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
    punto_reorden INT NOT NULL DEFAULT 0 CHECK (punto_reorden >= stock_minimo),
    stock_maximo INT NOT NULL DEFAULT 0 CHECK (stock_maximo >= punto_reorden),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    version BIGINT NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_refaccion_terminal_activa
    ON refacciones (terminal, activo);

CREATE INDEX IF NOT EXISTS idx_refaccion_stock
    ON refacciones (stock_actual, punto_reorden);

CREATE TABLE IF NOT EXISTS reservas_refacciones (
    id BIGSERIAL PRIMARY KEY,
    refaccion_id BIGINT NOT NULL REFERENCES refacciones(id),
    orden_trabajo_id BIGINT NOT NULL REFERENCES ordenes_trabajo(id),
    cantidad_reservada INT NOT NULL CHECK (cantidad_reservada > 0),
    cantidad_consumida INT NOT NULL DEFAULT 0
        CHECK (cantidad_consumida >= 0 AND cantidad_consumida <= cantidad_reservada),
    estado VARCHAR(20) NOT NULL CHECK (estado IN ('ACTIVA', 'PARCIAL', 'CONSUMIDA', 'LIBERADA')),
    motivo VARCHAR(500) NOT NULL,
    responsable VARCHAR(100) NOT NULL,
    fecha_reserva TIMESTAMP NOT NULL,
    fecha_cierre TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_reserva_refaccion_estado
    ON reservas_refacciones (refaccion_id, estado);

CREATE INDEX IF NOT EXISTS idx_reserva_refaccion_orden
    ON reservas_refacciones (orden_trabajo_id, estado);

CREATE TABLE IF NOT EXISTS movimientos_refacciones (
    id BIGSERIAL PRIMARY KEY,
    refaccion_id BIGINT NOT NULL REFERENCES refacciones(id),
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('ENTRADA', 'SALIDA', 'RESERVA', 'LIBERACION', 'CONSUMO')),
    cantidad INT NOT NULL CHECK (cantidad > 0),
    stock_antes INT NOT NULL CHECK (stock_antes >= 0),
    stock_despues INT NOT NULL CHECK (stock_despues >= 0),
    disponible_antes INT NOT NULL CHECK (disponible_antes >= 0),
    disponible_despues INT NOT NULL CHECK (disponible_despues >= 0),
    reserva_id BIGINT REFERENCES reservas_refacciones(id),
    orden_trabajo_id BIGINT,
    motivo VARCHAR(500) NOT NULL,
    responsable VARCHAR(100) NOT NULL,
    fecha TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_movimiento_refaccion_fecha
    ON movimientos_refacciones (refaccion_id, fecha DESC);

COMMIT;
