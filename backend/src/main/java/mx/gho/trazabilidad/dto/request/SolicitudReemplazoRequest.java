package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

public record SolicitudReemplazoRequest(
		@NotNull @Positive Long discoRetiradoId,
		@NotBlank String causa,
		@NotBlank String responsable,
		@DecimalMin("0.0") BigDecimal costoEstimado
) {
}
