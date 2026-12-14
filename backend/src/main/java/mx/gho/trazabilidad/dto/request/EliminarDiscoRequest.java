package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record EliminarDiscoRequest(@NotBlank @Size(max = 500) String motivo) {
}
