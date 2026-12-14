package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ActualizarTareaProyectoRequest(
		@NotBlank @Size(max = 180) String titulo,
		@Size(max = 3000) String descripcion,
		@NotBlank @Size(max = 100) String responsable,
		@NotBlank @Pattern(regexp = "Baja|Media|Alta|Critica|Crítica") String prioridad,
		@NotBlank @Pattern(regexp = "Pendiente|En proceso|Bloqueada|Finalizada") String estado,
		LocalDate fechaLimite,
		Long ordenTrabajoId
) { }
