package mx.gho.trazabilidad.dto.request;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record RevisionRequest(
	@NotNull Long discoId,
	@NotNull LocalDate fecha,
	@NotNull LocalDate proximaRevision,
	@NotBlank @Size(max = 100) String responsable,
	@NotBlank @Pattern(regexp = "Conforme|Con hallazgos") String resultado,
	@Size(max = 500) String observaciones,
	@NotNull @Valid MedicionesRevisionRequest mediciones
) { }
