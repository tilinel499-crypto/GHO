package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

public record ActualizarPoliticaSlaRequest(
        @Min(1) @Max(525600) Integer respuestaMinutos,
        @Min(1) @Max(525600) Integer resolucionMinutos,
        boolean activo
) { }
