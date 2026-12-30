package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearComentarioRequest;
import mx.gho.trazabilidad.dto.response.ComentarioOperativoResponse;
import mx.gho.trazabilidad.dto.response.NotificacionMencionResponse;
import mx.gho.trazabilidad.entity.ComentarioOperativo;
import mx.gho.trazabilidad.entity.NotificacionMencion;
import mx.gho.trazabilidad.repository.ComentarioOperativoRepository;
import mx.gho.trazabilidad.repository.NotificacionMencionRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.serviceImpl.SeguimientoOperativoService;
import mx.gho.trazabilidad.serviceImpl.OperationalFeedNotifier;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.LinkedHashSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.Set;

@RestController
@RequestMapping("/api/comentarios")
@PreAuthorize("isAuthenticated()")
public class ComentarioOperativoController {
	private static final Set<String> TARGET_TYPES = Set.of("DISCO", "MOVIMIENTO", "INCIDENCIA", "REEMPLAZO",
			"ORDEN_TRABAJO", "UNIDAD", "RECEPCION", "REVISION", "SOLICITUD", "SEGUIMIENTO_OPERATIVO");
	private static final Pattern MENTION_PATTERN = Pattern.compile("@([A-Za-z0-9._-]{1,100})");
	private final ComentarioOperativoRepository repository;
	private final NotificacionMencionRepository notificationRepository;
	private final UsuarioRepository userRepository;
	private final SeguimientoOperativoService followupService;
	private final OperationalFeedNotifier operationalFeedNotifier;

	public ComentarioOperativoController(ComentarioOperativoRepository repository,
			NotificacionMencionRepository notificationRepository, UsuarioRepository userRepository,
			SeguimientoOperativoService followupService, OperationalFeedNotifier operationalFeedNotifier) {
		this.repository = repository;
		this.notificationRepository = notificationRepository;
		this.userRepository = userRepository;
		this.followupService = followupService;
		this.operationalFeedNotifier = operationalFeedNotifier;
	}

	@GetMapping
	public java.util.List<ComentarioOperativoResponse> findAll(@RequestParam String tipo, @RequestParam String id,
			Authentication authentication) {
		String normalizedType = normalizeType(tipo);
		if (id == null || !id.trim().matches("[A-Za-z0-9._:-]{1,100}")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de registro no válido");
		}
		requireFollowupAccess(normalizedType, id, authentication);
		return repository.findByTipoObjetivoAndIdObjetivoOrderByFechaDesc(normalizedType, id.trim()).stream()
				.filter(comment -> !comment.isPrivado() || isModerator(authentication))
				.map(ComentarioOperativoResponse::from).toList();
	}

	@PostMapping
	@Transactional
	public ComentarioOperativoResponse create(@Valid @RequestBody CrearComentarioRequest request,
			Authentication authentication) {
		ComentarioOperativo comment = new ComentarioOperativo();
		String normalizedType = normalizeType(request.tipo());
		if (!request.id().trim().matches("[A-Za-z0-9._:-]{1,100}")) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de registro no válido");
		}
		requireFollowupAccess(normalizedType, request.id(), authentication);
		if ((request.privado() || request.importante()) && !isModerator(authentication)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"Solo Administradores y Supervisores pueden crear notas privadas o marcadas como importantes");
		}
		if (request.comentarioPadreId() != null) {
			ComentarioOperativo parent = repository.findById(request.comentarioPadreId())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario al que se responde no encontrado"));
			if (!parent.getTipoObjetivo().equals(normalizedType) || !parent.getIdObjetivo().equals(request.id().trim())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La respuesta debe pertenecer al mismo registro del comentario original");
			}
			if (parent.isPrivado() && !isModerator(authentication)) {
				throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario al que se responde no encontrado");
			}
			comment.setComentarioPadreId(parent.getId());
		}
		comment.setTipoObjetivo(normalizedType);
		comment.setIdObjetivo(request.id().trim());
		comment.setUsuario(authentication.getName());
		comment.setContenido(request.contenido().trim());
		comment.setFecha(LocalDateTime.now());
		comment.setImportante(request.importante());
		comment.setPrivado(request.privado());
		ComentarioOperativo saved = repository.saveAndFlush(comment);
		createMentionNotifications(saved, authentication.getName());
		operationalFeedNotifier.publishAfterCommit();
		return ComentarioOperativoResponse.from(saved);
	}

	@GetMapping("/notificaciones")
	public java.util.List<NotificacionMencionResponse> notifications(Authentication authentication) {
		return notificationRepository.findByDestinatarioOrderByFechaDesc(authentication.getName()).stream()
				.map(NotificacionMencionResponse::from).toList();
	}

	@PatchMapping("/notificaciones/{id}/leida")
	@Transactional
	public NotificacionMencionResponse markMentionRead(@PathVariable Long id, Authentication authentication) {
		NotificacionMencion notification = notificationRepository.findByIdAndDestinatario(id, authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Notificación no encontrada"));
		notification.setLeida(true);
		return NotificacionMencionResponse.from(notificationRepository.save(notification));
	}

	private String normalizeType(String value) {
		String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
		if (!TARGET_TYPES.contains(normalized)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de registro no válido para comentarios");
		}
		return normalized;
	}

	private boolean isModerator(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}

	private void requireFollowupAccess(String normalizedType, String id, Authentication authentication) {
		if (!"SEGUIMIENTO_OPERATIVO".equals(normalizedType)) return;
		try {
			followupService.requireFollowupAccess(Long.parseLong(id.trim()), authentication.getName(),
					isGlobalFollowupReader(authentication));
		} catch (NumberFormatException exception) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de seguimiento no válido");
		}
	}

	private boolean isGlobalFollowupReader(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}

	private void createMentionNotifications(ComentarioOperativo comment, String author) {
		Matcher matcher = MENTION_PATTERN.matcher(comment.getContenido());
		Set<String> mentionedUsers = new LinkedHashSet<>();
		while (matcher.find()) mentionedUsers.add(matcher.group(1));
		for (String username : mentionedUsers) {
			if (username.equalsIgnoreCase(author)) continue;
			var user = userRepository.findByUsername(username)
					.filter(existing -> existing.isActivo())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
							"No existe un usuario activo llamado @" + username));
			if ("SEGUIMIENTO_OPERATIVO".equals(comment.getTipoObjetivo())) {
				try {
					followupService.requireFollowupAccess(Long.parseLong(comment.getIdObjetivo()), user.getUsername(),
							user.getRol() != null && Set.of("Administrador", "Supervisor").contains(user.getRol().getNombre()));
				} catch (NumberFormatException exception) {
					throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de seguimiento no válido");
				}
			}
			if (comment.isPrivado() && !Set.of("Administrador", "Supervisor").contains(user.getRol().getNombre())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Las notas privadas solo pueden mencionar Administradores o Supervisores");
			}
			NotificacionMencion notification = new NotificacionMencion();
			notification.setDestinatario(user.getUsername());
			notification.setComentarioId(comment.getId());
			notification.setTipoObjetivo(comment.getTipoObjetivo());
			notification.setIdObjetivo(comment.getIdObjetivo());
			notification.setAutor(author);
			notification.setResumen(comment.getContenido().length() > 240
					? comment.getContenido().substring(0, 237) + "..."
					: comment.getContenido());
			notification.setFecha(comment.getFecha());
			notification.setLeida(false);
			notificationRepository.save(notification);
		}
	}
}
