package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ActualizarSeguimientoOperativoRequest(
        @NotBlank @Size(max = 80) String categoria,
        @NotBlank @Pattern(regexp = "Baja|Media|Alta|Critica|Crítica") String prioridad,
        @NotBlank @Pattern(regexp = "Pendiente|En proceso|Bloqueada|Resuelta") String estado,
        @NotBlank @Size(max = 100) String responsable,
        @NotBlank @Size(min = 5, max = 500) String nota
) {
}
