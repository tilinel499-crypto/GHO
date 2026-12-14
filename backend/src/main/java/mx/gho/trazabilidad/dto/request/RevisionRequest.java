package mx.gho.trazabilidad.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record RevisionRequest(
	@NotBlank @Pattern(regexp = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}") String solicitudId,
	@NotNull Long discoId,
	@NotNull LocalDate fecha,
	@NotNull LocalDate proximaRevision,
	@NotBlank @Pattern(regexp = "Conforme|Con hallazgos") String resultado,
	@Size(max = 500) String observaciones,
	@NotNull @Valid MedicionesRevisionRequest mediciones
) { }
