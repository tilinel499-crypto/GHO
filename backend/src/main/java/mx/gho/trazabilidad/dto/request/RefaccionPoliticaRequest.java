package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Min;

public record RefaccionPoliticaRequest(
        @Min(0) int stockMinimo,
        @Min(0) int puntoReorden,
        @Min(0) int stockMaximo
) { }
