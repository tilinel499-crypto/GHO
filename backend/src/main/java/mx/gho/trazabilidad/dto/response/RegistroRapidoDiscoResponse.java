package mx.gho.trazabilidad.dto.response;

import java.time.LocalDateTime;

public record RegistroRapidoDiscoResponse(
        String resultado,
        DiscoResponse disco,
        Long validacionId,
        LocalDateTime fechaRegistro,
        String mensaje
) {
}
