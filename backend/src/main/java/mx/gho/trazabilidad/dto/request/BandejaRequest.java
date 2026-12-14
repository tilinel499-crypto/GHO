package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record BandejaRequest(
        @NotNull Long grabadorId,
        @NotBlank @Pattern(regexp = "D[0-9]{2}", message = "La posición debe tener el formato D01")
        String posicion
) {
}
