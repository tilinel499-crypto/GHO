package mx.gho.trazabilidad.dto.response;

import java.time.LocalDateTime;

public record CapturaQrAtencionResponse(Long discoId, LocalDateTime fechaAtencion) {
}
