package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record CapturaQrRequest(
	@NotNull @Positive Long discoId,
	@NotBlank @Size(max = 20) String numeroUnidad,
	@NotBlank @Size(max = 180) String destino,
	@NotBlank @Size(max = 120) String nombreChofer,
	boolean tieneIncidencia,
	@Size(max = 100) String tipoIncidencia,
	@Size(max = 500) String descripcionIncidencia,
	boolean atendioRevision
) {
}
