package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ActualizarEstadoRecepcionRequest(
		@NotBlank @Size(max = 30) String estado,
		@NotBlank @Size(min = 5, max = 1000) String nota,
		@NotBlank @Size(max = 100) String responsable
) { }
