package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ReservaRefaccionRequest(
        @NotNull @Positive Long ordenTrabajoId,
        @Positive int cantidad,
        @NotBlank @Size(max = 500) String motivo
) { }
