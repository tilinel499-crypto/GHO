package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ActualizarChecklistRecepcionRequest(
		@NotNull @Size(max = 4) List<@Size(max = 30) String> checklist
) { }
