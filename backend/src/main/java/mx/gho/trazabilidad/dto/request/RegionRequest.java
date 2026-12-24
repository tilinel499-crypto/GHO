package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegionRequest(
        @NotBlank @Size(max = 20) @Pattern(regexp = "[A-Za-z0-9-]+") String codigo,
        @NotBlank @Size(max = 120) String nombre
) { }
