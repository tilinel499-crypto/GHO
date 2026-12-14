package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.NotificacionMencion;

import java.time.LocalDateTime;

public record NotificacionMencionResponse(Long id, Long comentarioId, String tipo, String idRegistro,
		String autor, String resumen, LocalDateTime fecha, boolean leida) {
	public static NotificacionMencionResponse from(NotificacionMencion notification) {
		return new NotificacionMencionResponse(notification.getId(), notification.getComentarioId(),
				notification.getTipoObjetivo(), notification.getIdObjetivo(), notification.getAutor(),
				notification.getResumen(), notification.getFecha(), notification.isLeida());
	}
}
