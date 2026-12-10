package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;

import java.math.BigDecimal;

public record ActualizarReemplazoRequest(
		@NotBlank String etapa,
		Long discoNuevoId,
		@DecimalMin("0.0") BigDecimal costoReal
) {
}
