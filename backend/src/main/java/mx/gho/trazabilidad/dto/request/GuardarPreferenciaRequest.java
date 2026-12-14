package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GuardarPreferenciaRequest(
		@NotBlank @Size(max = 30) String tipo,
		@NotBlank @Size(max = 120) String clave,
		@NotBlank @Size(max = 100000) String valor
) {
}
