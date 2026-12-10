package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record ActualizarSlaIncidenciaRequest(
		@Min(1) @Max(8760) Integer slaHoras
) {
}
