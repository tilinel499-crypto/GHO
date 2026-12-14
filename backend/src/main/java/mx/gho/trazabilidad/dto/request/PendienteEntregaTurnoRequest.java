package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record PendienteEntregaTurnoRequest(
        @NotBlank @Pattern(regexp = "Revision|Incidencia|Orden") String tipo,
        @NotBlank @Size(max = 100) String folio,
        @NotBlank @Size(max = 180) String titulo,
        LocalDate fechaObjetivo
) { }
