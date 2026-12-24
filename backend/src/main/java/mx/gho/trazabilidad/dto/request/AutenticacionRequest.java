package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;

public record AutenticacionRequest(
        @NotBlank(message = "El nombre de usuario es obligatorio") String username,
        @NotBlank(message = "La contraseña es obligatoria") String password,
        String rol
) {
}
