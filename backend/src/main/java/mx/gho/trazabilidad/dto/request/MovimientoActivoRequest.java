package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record MovimientoActivoRequest(
	@NotNull Long discoId,
	@NotBlank @Pattern(regexp = "ASIGNACION|TRASLADO|RETIRO|DEVOLUCION|SUSTITUCION") String tipo,
	@Size(max = 120) String terminal,
	@Size(max = 50) String unidad,
	@Size(max = 80) String dvr,
	@Size(max = 80) String rack,
	@Size(max = 40) String bahia,
	@NotBlank @Size(max = 100) String responsable,
	@NotBlank @Size(min = 10, max = 500) String motivo,
	@NotNull LocalDate fecha
) { }
