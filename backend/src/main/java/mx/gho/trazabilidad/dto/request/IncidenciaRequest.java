package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

public record IncidenciaRequest(
	Long discoId,
	@Size(max = 40) String activoTipo,
	@Size(max = 100) String activoId,
	@NotBlank @Size(max = 100) String tipo,
	@NotBlank @Size(max = 500) String descripcion,
	@NotBlank @Size(max = 30) String prioridad,
	@NotBlank @Size(max = 100) String responsable,
	LocalDate fechaReporte,
	@Min(1) @Max(8760) Integer slaHoras,
	List<@Size(max = 255) String> evidencias
) { }
