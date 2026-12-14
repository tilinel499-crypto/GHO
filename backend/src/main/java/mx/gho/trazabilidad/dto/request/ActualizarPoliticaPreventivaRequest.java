package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record ActualizarPoliticaPreventivaRequest(
        @Min(1) @Max(120) Integer temperaturaMaximaC,
        @Min(1) @Max(1000000) Integer sectoresDanadosDesde,
        @Min(1) @Max(1000000000L) Long horasUsoDesde,
        boolean activo
) { }
