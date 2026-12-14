package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ActualizarDetalleOrdenRequest(
		@NotBlank @Size(max = 100) String responsable,
		@Size(max = 5000) String actividades,
		@Size(max = 5000) String materiales,
		LocalDate vencimiento
) { }
