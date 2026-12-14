package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegistrarPruebaRestauracionRequest(
        @NotBlank @Size(max = 120) String destino,
        @NotBlank @Pattern(regexp = "EXITOSA|FALLIDA") String resultado,
        @NotBlank @Size(min = 20, max = 1000) String evidencia
) { }
