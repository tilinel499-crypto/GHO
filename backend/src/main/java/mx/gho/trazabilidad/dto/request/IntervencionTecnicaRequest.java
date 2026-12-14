package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;

public record IntervencionTecnicaRequest(
        @NotNull @Positive Long unidadId,
        Long bandejaId,
        Long discoRetiradoId,
        Long discoInstaladoId,
        @NotBlank @Size(max = 60) String actividad,
        @NotBlank @Size(max = 500) String motivo,
        @Size(max = 5000) String observaciones,
        @NotBlank @Pattern(regexp = "Pendiente|En proceso|Finalizada|Cancelada") String estado,
        @NotBlank @Size(max = 40) String resultado,
        @NotNull LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        @Size(max = 80) String claveSincronizacion
) {}
