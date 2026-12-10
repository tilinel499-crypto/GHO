package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public record MedicionesRevisionRequest(
	@NotNull @Min(0) @Max(120) Integer temperaturaC,
	@NotNull @Min(0) Integer sectoresDanados,
	@NotNull @Min(0) Long horasUso,
	@NotBlank @Pattern(regexp = "Excelente|Bueno|Advertencia|Critico|Crítico") String smart
) { }
