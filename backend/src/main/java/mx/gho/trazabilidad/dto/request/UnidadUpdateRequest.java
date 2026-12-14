package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UnidadUpdateRequest(
        @NotBlank @Size(max = 150) String nombre,
        @Positive Long terminalId,
        @NotNull Boolean activo,
        @NotBlank @Size(max = 500) String motivo
) {
}
