package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CrearSolicitudSoporteRequest(
		@NotNull Long discoId,
		@NotBlank @Size(max = 180) String titulo,
		@NotBlank @Size(max = 5000) String descripcion,
		@NotBlank @Pattern(regexp = "Baja|Media|Alta|Critica|Crítica") String prioridad
) { }
