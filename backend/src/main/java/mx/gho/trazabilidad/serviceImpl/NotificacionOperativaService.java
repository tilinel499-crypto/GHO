package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.NotificacionOperativaResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.NotificacionOperativa;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.NotificacionOperativaRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

@Service
public class NotificacionOperativaService {
	private final NotificacionOperativaRepository notificationRepository;
	private final UsuarioRepository usuarioRepository;

	public NotificacionOperativaService(NotificacionOperativaRepository notificationRepository,
			UsuarioRepository usuarioRepository) {
		this.notificationRepository = notificationRepository;
		this.usuarioRepository = usuarioRepository;
	}

	@Transactional
	public void notifyDiskRegistered(Disco disk, Long eventId, String actor) {
		Map<String, Usuario> recipients = new LinkedHashMap<>();
		Terminal terminal = disk.getTerminalActual();
		if (terminal == null && disk.getUnidadActual() != null) {
			terminal = disk.getUnidadActual().getTerminal();
		}
		Terminal eventTerminal = terminal;
		usuarioRepository.findByActivoTrueAndRol_NombreOrderByNombreAsc("Gerente").stream()
				.filter(user -> user.getJefe() == null || hasAssignedTerminal(user, eventTerminal))
				.forEach(user -> recipients.put(user.getUsername(), user));

		if (terminal != null) {
			Long terminalId = terminal.getId();
			usuarioRepository.findByActivoTrueAndRol_NombreAndTerminal_IdOrderByNombreAsc("Jefe", terminalId)
					.forEach(user -> recipients.put(user.getUsername(), user));
			usuarioRepository.findDistinctByActivoTrueAndRol_NombreAndTerminalesACargo_IdOrderByNombreAsc(
					"Jefe", terminalId).forEach(user -> recipients.put(user.getUsername(), user));
		}

		String terminalName = terminal == null ? disk.getTerminalNombre() : terminal.getNombre();
		for (Usuario recipient : recipients.values()) {
			if (Objects.equals(recipient.getUsername(), actor)) continue;
			NotificacionOperativa notification = new NotificacionOperativa();
			notification.setDestinatario(recipient.getUsername());
			notification.setEventoId(eventId);
			notification.setDiscoId(disk.getId());
			notification.setClave(disk.getClave());
			notification.setTerminal(terminalName == null || terminalName.isBlank()
					? "Terminal sin asignar" : terminalName);
			notification.setAutor(actor);
			notification.setFecha(LocalDateTime.now());
			notification.setLeida(false);
			notificationRepository.save(notification);
		}
	}

	private boolean hasAssignedTerminal(Usuario user, Terminal terminal) {
		if (terminal == null) return false;
		if (user.getTerminal() != null && user.getTerminal().getId().equals(terminal.getId())) return true;
		return user.getTerminalesACargo().stream()
				.anyMatch(assigned -> assigned.getId().equals(terminal.getId()));
	}

	@Transactional(readOnly = true)
	public List<NotificacionOperativaResponse> findMine(String username) {
		return notificationRepository.findTop100ByDestinatarioOrderByFechaDesc(username).stream()
				.map(NotificacionOperativaResponse::from).toList();
	}

	@Transactional
	public NotificacionOperativaResponse markRead(Long id, String username) {
		NotificacionOperativa notification = notificationRepository.findByIdAndDestinatario(id, username)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificación no encontrada"));
		notification.setLeida(true);
		return NotificacionOperativaResponse.from(notificationRepository.save(notification));
	}
}
