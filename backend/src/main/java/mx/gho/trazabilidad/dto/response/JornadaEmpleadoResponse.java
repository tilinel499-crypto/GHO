package mx.gho.trazabilidad.dto.response;

import java.time.Instant;

public record JornadaEmpleadoResponse(
        Long usuarioId,
        String nombre,
        String username,
        String rol,
        String terminal,
        boolean cuentaActiva,
        boolean enJornada,
        Instant inicioActual,
        long minutosTrabajados) {}
