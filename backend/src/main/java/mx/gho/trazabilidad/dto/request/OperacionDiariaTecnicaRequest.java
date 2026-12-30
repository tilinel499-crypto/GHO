package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;

public record OperacionDiariaTecnicaRequest(
        @NotNull @Positive Long unidadId,
        @NotNull @Positive Long discoBajaId,
        @NotNull @Positive Long discoSubeId,
        @NotBlank @Pattern(regexp = "D1|D2") String posicionDisco,
        @Size(max = 20) String placa,
        boolean confirmacionFisicaDiscoBaja,
        @NotBlank @Size(max = 150) String chofer,
        @NotBlank @Size(max = 150) String destino,
        @NotBlank @Size(max = 150) String ubicacionResguardo,
        @NotBlank @Pattern(regexp = "INSTALACION_NORMAL|REEMPLAZO_POR_FALLA|MANTENIMIENTO_PREVENTIVO|MANTENIMIENTO_CORRECTIVO|OTRA")
        String observacion,
        @Size(max = 500) String detalleObservacion,
        @Size(max = 100) String bandejaCodigoQr
) {
}
