package mx.gho.trazabilidad.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;

public record RegistrarDiscoConIdentificadorRequest(
        @NotNull @Valid DiscoRequest disco,
        @NotNull @Valid CrearIdentificadorDiscoRequest identificador
) {
}
