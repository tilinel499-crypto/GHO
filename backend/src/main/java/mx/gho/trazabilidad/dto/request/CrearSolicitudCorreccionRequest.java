package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record CrearSolicitudCorreccionRequest(
        @NotNull Long operacionId,
        @NotBlank @Size(min = 10, max = 2000) String motivo,
        @NotBlank @Size(min = 10, max = 2000) String correccionPropuesta
) { }
