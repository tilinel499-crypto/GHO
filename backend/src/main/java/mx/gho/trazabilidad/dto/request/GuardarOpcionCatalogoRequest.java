package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GuardarOpcionCatalogoRequest(
		@NotBlank @Size(max = 120) String valor
) {
}
