package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegistroRapidoDiscoRequest(
        @NotBlank @Size(max = 200) String identificador,
        @NotBlank @Size(max = 100) String marca,
        @NotBlank @Size(max = 100) String modelo,
        @Size(max = 150) String numeroSerie,
        @Size(max = 150) String terminal,
        @Size(max = 20) String tipoIdentificador,
        Boolean reportarDiscrepancia
) {
}
