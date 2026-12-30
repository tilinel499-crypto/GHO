package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CrearSeguimientoOperativoRequest(
        @NotBlank @Pattern(regexp = "OPERACION_DIARIA|INCIDENCIA|ORDEN_TRABAJO|INTERVENCION|MOVIMIENTO|RECEPCION")
        String tipoObjetivo,
        @NotBlank @Pattern(regexp = "[A-Za-z0-9._:-]{1,100}") String idObjetivo,
        @NotBlank @Size(max = 80) String categoria,
        @NotBlank @Pattern(regexp = "Baja|Media|Alta|Critica|Crítica") String prioridad,
        @NotBlank @Size(max = 100) String responsable
) {
}
