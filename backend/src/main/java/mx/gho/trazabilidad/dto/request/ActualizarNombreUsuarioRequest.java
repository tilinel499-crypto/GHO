package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ActualizarNombreUsuarioRequest(
        @NotBlank @Size(max = 150) String nombre) {
}
