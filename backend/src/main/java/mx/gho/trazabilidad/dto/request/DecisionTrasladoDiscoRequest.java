package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DecisionTrasladoDiscoRequest(
        @NotBlank @Pattern(regexp = "APROBAR|RECHAZAR") String decision,
        @Size(max = 500) String nota
) {
}
