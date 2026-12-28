package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record ConsumoRefaccionRequest(
        @Positive int cantidad,
        @Size(max = 500) String motivo
) { }
