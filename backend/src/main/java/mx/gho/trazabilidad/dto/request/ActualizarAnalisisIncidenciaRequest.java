package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ActualizarAnalisisIncidenciaRequest(
		@Size(max = 1000) String sintomaObservado,
		@Size(max = 1000) String causaAnalisis,
		@NotBlank @Size(max = 20) String estadoCausa,
		@Size(max = 1000) String accionCorrectiva
) {
}
