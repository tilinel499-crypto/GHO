package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record RecepcionDiscoRequest(
		@NotNull Long discoId,
		@NotBlank @Size(max = 120) String terminal,
		@NotBlank @Size(max = 100) String recibidoPor,
		@NotBlank @Size(max = 500) String condicionLlegada,
		@NotNull LocalDateTime fechaRecepcion
) { }
