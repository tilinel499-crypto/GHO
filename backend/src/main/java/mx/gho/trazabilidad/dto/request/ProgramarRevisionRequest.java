package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.FutureOrPresent;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record ProgramarRevisionRequest(
		@NotNull @FutureOrPresent LocalDate proximaRevision,
		@NotBlank @Size(max = 100) String responsable,
		@NotBlank @Size(min = 10, max = 500) String motivo
) { }
