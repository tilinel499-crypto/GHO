package mx.gho.trazabilidad.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ImportacionComparativaRequest(
		@NotNull List<@Valid DiscoRequest> nuevos,
		@NotNull List<@Valid Actualizacion> actualizaciones,
		@NotBlank @Size(max = 500) String motivo
) {
	public record Actualizacion(@NotNull Long discoId, @NotNull @Valid DiscoRequest disco) {
	}
}
