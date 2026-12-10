package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ActualizarCicloVidaRequest(
		@NotBlank @Size(max = 40) String etapa,
		@NotBlank @Size(min = 5, max = 500) String motivo,
		Long discoSustitutoId
) {
}
