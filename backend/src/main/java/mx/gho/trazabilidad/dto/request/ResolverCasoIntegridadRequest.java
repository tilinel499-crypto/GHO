package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ResolverCasoIntegridadRequest(
        @NotBlank @Pattern(regexp = "EN_REVISION|RESUELTO") String estado,
        @NotBlank @Size(min = 10, max = 1000) String nota
) { }
