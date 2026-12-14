package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record GrabadorRequest(
        @NotBlank @Size(max = 50) String tipo,
        @NotBlank @Size(max = 100) String marca,
        @NotBlank @Size(max = 100) String modelo,
        @Size(max = 45) String ip,
        @Size(max = 200) String ubicacion,
        Boolean activo,
        @Min(1) Integer capacidadMaxima,
        Long terminalId,
        Long unidadId
) {
}
