package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CrearComentarioRequest(
		@NotBlank @Size(max = 40) String tipo,
		@NotBlank @Size(max = 100) String id,
		@NotBlank @Size(max = 5000) String contenido,
		Long comentarioPadreId,
		boolean importante,
		boolean privado
) {
}
