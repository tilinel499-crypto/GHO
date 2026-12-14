package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record MetadatoGrabacionRequest(
        @NotNull @Positive Long discoId,
        Long unidadId,
        Long revisionId,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        @NotNull @PositiveOrZero Integer camarasDetectadas,
        @PositiveOrZero BigDecimal espacioOcupadoGb,
        @PositiveOrZero BigDecimal espacioDisponibleGb,
        @NotBlank @Pattern(regexp = "DISPONIBLE|INCOMPLETA|SIN_GRABACIONES|NO_VERIFICADA") String estadoGrabacion,
        @Size(max = 5000) String observaciones
) {}
