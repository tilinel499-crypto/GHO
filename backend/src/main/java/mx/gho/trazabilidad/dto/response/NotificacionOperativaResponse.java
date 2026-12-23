package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.NotificacionOperativa;

import java.time.LocalDateTime;

public record NotificacionOperativaResponse(Long id, Long discoId, String clave, String terminal,
		String autor, LocalDateTime fecha, boolean leida) {
	public static NotificacionOperativaResponse from(NotificacionOperativa notification) {
		return new NotificacionOperativaResponse(notification.getId(), notification.getDiscoId(),
				notification.getClave(), notification.getTerminal(), notification.getAutor(),
				notification.getFecha(), notification.isLeida());
	}
}
