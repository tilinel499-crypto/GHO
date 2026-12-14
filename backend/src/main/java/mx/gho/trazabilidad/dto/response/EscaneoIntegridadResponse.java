package mx.gho.trazabilidad.dto.response;

import java.time.LocalDateTime;
import java.util.List;

public record EscaneoIntegridadResponse(
        LocalDateTime fecha,
        int hallazgosDetectados,
        int casosNuevos,
        int casosActualizados,
        List<CasoIntegridadResponse> casos
) { }
