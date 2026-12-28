package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CrearProyectoRequest(
		@NotBlank @Size(max = 180) String nombre,
		@Size(max = 3000) String objetivo,
		@NotBlank @Size(max = 100) String responsable,
		LocalDate fechaInicio,
		LocalDate fechaLimite,
		Long terminalId
) { }
