package mx.gho.trazabilidad.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CamaraRequest(
        @NotBlank @Size(max = 50) String clave,
        @Size(max = 100) String marca,
        @Size(max = 100) String modelo,
        @Size(max = 100) String tipo,
        @Size(max = 45) String ip,
        @Size(max = 200) String ubicacion,
        @Size(max = 40) String estado,
        Boolean activo,
        Long terminalId,
        Long grabadorId
) {
}
