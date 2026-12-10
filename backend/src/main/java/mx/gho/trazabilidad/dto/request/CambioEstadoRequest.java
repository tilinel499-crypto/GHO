package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CambioEstadoRequest(
	@NotBlank @Size(max = 30) String estado,
	@NotBlank @Size(max = 100) String responsable,
	@Size(max = 1000) String nota,
	@Size(max = 40) String resultado
) { }
