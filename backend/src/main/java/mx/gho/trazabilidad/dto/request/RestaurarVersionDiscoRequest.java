package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RestaurarVersionDiscoRequest(
		@NotNull Long versionId,
		@NotBlank @Size(max = 500) String motivo
) {
}
