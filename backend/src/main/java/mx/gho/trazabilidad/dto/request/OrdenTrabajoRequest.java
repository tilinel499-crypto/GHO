package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record OrdenTrabajoRequest(
	@NotBlank @Size(max = 180) String titulo,
	@NotBlank @Size(max = 100) String activo,
	@Size(max = 40) String activoTipo,
	@NotBlank @Size(max = 120) String terminal,
	@NotBlank @Size(max = 100) String responsable,
	@NotBlank @Size(max = 30) String prioridad,
	@NotNull LocalDate fecha,
	LocalDate vencimiento,
	Long incidenciaId,
	@Size(max = 5000) String actividades,
	@Size(max = 5000) String materiales
) { }
