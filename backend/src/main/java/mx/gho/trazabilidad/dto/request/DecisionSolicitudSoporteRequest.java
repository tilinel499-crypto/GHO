package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record DecisionSolicitudSoporteRequest(
		@NotBlank String decision,
		@Size(max = 100) String responsable,
		LocalDate fechaVencimiento,
		@Size(max = 1000) String nota
) { }
