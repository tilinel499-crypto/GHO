package mx.gho.trazabilidad.dto.response;

import java.time.LocalDate;
import java.time.Instant;
import java.util.List;

public record JornadaPersonalResponse(
        LocalDate fecha,
        boolean enJornada,
        Instant inicioActual,
        long minutosTrabajados,
        List<RegistroResponse> registros) {

    public record RegistroResponse(
            Long id,
            Instant inicio,
            Instant fin,
            long minutos) {}
}
