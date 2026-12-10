package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PoliticaInventarioRequest(
		@NotBlank @Size(max = 180) String ubicacion,
		@Min(0) int stockMinimo,
		@Min(0) int stockMaximo,
		@Min(0) int puntoReorden
) {
}
