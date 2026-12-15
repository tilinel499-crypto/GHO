package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record DecisionSolicitudCorreccionRequest(
        @NotBlank @Pattern(regexp = "APROBAR|RECHAZAR") String decision,
        @Size(max = 1000) String nota
) { }
