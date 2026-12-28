package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record MovimientoRefaccionRequest(
        @NotBlank @Pattern(regexp = "ENTRADA|SALIDA") String tipo,
        @Positive int cantidad,
        @NotBlank @Size(max = 500) String motivo
) { }
