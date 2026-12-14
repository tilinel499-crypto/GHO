package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UnidadCreateRequest(
        @NotBlank @Size(max = 50) String clave,
        @NotBlank @Size(max = 150) String nombre,
        @Positive Long terminalId,
        @NotBlank @Size(max = 500) String motivo
) {
}
