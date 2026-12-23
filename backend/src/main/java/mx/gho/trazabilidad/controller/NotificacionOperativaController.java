package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.NotificacionOperativaResponse;
import mx.gho.trazabilidad.serviceImpl.NotificacionOperativaService;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/notificaciones/operativas")
public class NotificacionOperativaController {
	private final NotificacionOperativaService notificationService;

	public NotificacionOperativaController(NotificacionOperativaService notificationService) {
		this.notificationService = notificationService;
	}

	@GetMapping
	public List<NotificacionOperativaResponse> findMine(Authentication authentication) {
		return notificationService.findMine(authentication.getName());
	}

	@PatchMapping("/{id}/leida")
	@Transactional
	public NotificacionOperativaResponse markRead(@PathVariable Long id, Authentication authentication) {
		return notificationService.markRead(id, authentication.getName());
	}
}
