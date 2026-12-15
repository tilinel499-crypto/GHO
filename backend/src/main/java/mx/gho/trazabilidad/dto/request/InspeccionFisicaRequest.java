package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record InspeccionFisicaRequest(
        @NotNull Long unidadId,
        Long discoId,
        Long bandejaId,
        @NotNull @Pattern(regexp = "BIEN|OBSERVACION|NO_APLICA") String estadoDisco,
        @NotNull @Pattern(regexp = "BIEN|OBSERVACION|NO_APLICA") String estadoBandeja,
        @NotNull @Pattern(regexp = "BIEN|OBSERVACION|NO_APLICA") String estadoConexiones,
        @NotNull @Pattern(regexp = "BIEN|OBSERVACION|NO_APLICA") String estadoGrabador,
        @NotNull @Pattern(regexp = "BIEN|OBSERVACION|NO_APLICA") String estadoIdentificacion,
        @Size(max = 1500) String observaciones
) { }
