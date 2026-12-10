package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record BootstrapAdminRequest(
        @NotBlank @Size(max = 150) String nombre,
        @NotBlank @Size(max = 100) String username,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotBlank @Size(max = 256) String bootstrapKey
) { }