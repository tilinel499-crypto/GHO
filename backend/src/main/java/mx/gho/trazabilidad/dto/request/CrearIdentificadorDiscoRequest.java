package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CrearIdentificadorDiscoRequest(
        @NotBlank @Size(max = 30) String tipo,
        @NotBlank @Size(max = 200) String valor
) {
}
