package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RechazarSolicitudTerminalRequest(
        @NotBlank @Size(max = 500) String motivo
) { }
