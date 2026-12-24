package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record UsuarioRequest(
        @NotBlank @Size(max = 150) String nombre,
        @NotBlank @Size(max = 100) String username,
        @NotBlank @Size(min = 12, max = 128) String password,
        @NotBlank @Size(max = 100) String rol,
        @Positive Long terminalId,
        @Positive Long jefeId
) {
    public UsuarioRequest(String nombre, String username, String password, String rol, Long terminalId) {
        this(nombre, username, password, rol, terminalId, null);
    }
}