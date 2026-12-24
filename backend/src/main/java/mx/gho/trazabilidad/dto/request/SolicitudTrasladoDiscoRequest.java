package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record SolicitudTrasladoDiscoRequest(
        @NotNull @Positive Long discoId,
        @NotNull @Positive Long terminalDestinoId,
        @Positive Long unidadDestinoId,
        @Size(max = 80) String dvrDestino,
        @Size(max = 80) String rackDestino,
        @Size(max = 40) String bahiaDestino,
        @NotBlank @Size(min = 10, max = 500) String motivo
) {
}
