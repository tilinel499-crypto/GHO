package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record CrearReservaInventarioRequest(
		@NotNull Long discoId,
		@NotBlank @Size(max = 180) String destino,
		@NotBlank @Size(max = 500) String motivo,
		LocalDate fechaVencimiento
) {
}
