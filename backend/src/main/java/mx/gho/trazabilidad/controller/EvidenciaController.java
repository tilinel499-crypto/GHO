package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.ArchivoEvidenciaResponse;
import mx.gho.trazabilidad.entity.ArchivoEvidencia;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.ComentarioOperativoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.InspeccionFisicaRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import mx.gho.trazabilidad.serviceImpl.SeguimientoOperativoService;
import mx.gho.trazabilidad.serviceImpl.OperationalFeedNotifier;
import mx.gho.trazabilidad.service.EvidenciaService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/evidencias")
public class EvidenciaController {
	private final EvidenciaService evidenciaService;
	private final EventoOperativoRepository eventoRepository;
	private final ComentarioOperativoRepository commentRepository;
	private final IntervencionTecnicaRepository interventionRepository;
	private final InspeccionFisicaRepository inspectionRepository;
	private final TerminalAccessService terminalAccessService;
	private final SeguimientoOperativoService followupService;
	private final OperationalFeedNotifier operationalFeedNotifier;

	public EvidenciaController(EvidenciaService evidenciaService, EventoOperativoRepository eventoRepository,
			ComentarioOperativoRepository commentRepository, IntervencionTecnicaRepository interventionRepository,
			InspeccionFisicaRepository inspectionRepository, TerminalAccessService terminalAccessService,
			SeguimientoOperativoService followupService, OperationalFeedNotifier operationalFeedNotifier) {
		this.evidenciaService = evidenciaService;
		this.eventoRepository = eventoRepository;
		this.commentRepository = commentRepository;
		this.interventionRepository = interventionRepository;
		this.inspectionRepository = inspectionRepository;
		this.terminalAccessService = terminalAccessService;
		this.followupService = followupService;
		this.operationalFeedNotifier = operationalFeedNotifier;
	}

	@GetMapping
	public List<ArchivoEvidenciaResponse> findAll(@RequestParam String tipo, @RequestParam String id,
			Authentication authentication) {
		requireAuxiliaryEvidenceScope(tipo, id, authentication);
		requireInspectionAccess(tipo, id, authentication);
		requireCommentAccess(tipo, id, authentication);
		requireInterventionAccess(tipo, id, authentication, false, false);
		return evidenciaService.findAll(tipo, id).stream().map(ArchivoEvidenciaResponse::from).toList();
	}

	@GetMapping("/{id}/contenido")
	public ResponseEntity<Resource> load(@PathVariable Long id, Authentication authentication) {
		ArchivoEvidencia archivo = evidenciaService.findById(id);
		requireAuxiliaryEvidenceScope(archivo.getTipoObjetivo(), archivo.getIdObjetivo(), authentication);
		requireInspectionAccess(archivo.getTipoObjetivo(), archivo.getIdObjetivo(), authentication);
		requireCommentAccess(archivo.getTipoObjetivo(), archivo.getIdObjetivo(), authentication);
		requireInterventionAccess(archivo.getTipoObjetivo(), archivo.getIdObjetivo(), authentication, false, false);
		Resource resource = evidenciaService.load(id);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(archivo.getTipoContenido()))
				.contentLength(archivo.getTamano())
				.cacheControl(CacheControl.noStore())
				.header("X-Content-Type-Options", "nosniff")
				.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
						.filename(archivo.getNombreOriginal(), StandardCharsets.UTF_8).build().toString())
				.body(resource);
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@Transactional
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Coordinador','Jefe')")
	public ResponseEntity<ArchivoEvidenciaResponse> upload(
			@RequestParam String tipo,
			@RequestParam String id,
			@RequestParam("archivo") MultipartFile archivo,
			Authentication authentication) {
		requireAuxiliaryEvidenceScope(tipo, id, authentication);
		requireInspectionAccess(tipo, id, authentication);
		requireCommentAccess(tipo, id, authentication);
		requireInterventionAccess(tipo, id, authentication, false, false);
		requireInterventionAccess(tipo, id, authentication, true, false);
		ArchivoEvidencia saved = evidenciaService.save(tipo, id, archivo, authentication.getName());
		recordEvent(saved, "EVIDENCIA_ADJUNTADA", authentication.getName());
		operationalFeedNotifier.publishAfterCommit();
		return ResponseEntity.status(201).body(ArchivoEvidenciaResponse.from(saved));
	}

	@DeleteMapping("/{id}")
	@Transactional
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
		ArchivoEvidencia evidence = evidenciaService.findById(id);
		requireCommentAccess(evidence.getTipoObjetivo(), evidence.getIdObjetivo(), authentication);
		requireInterventionAccess(evidence.getTipoObjetivo(), evidence.getIdObjetivo(), authentication, true, true);
		evidenciaService.delete(id);
		recordEvent(evidence, "EVIDENCIA_ELIMINADA", authentication.getName());
		operationalFeedNotifier.publishAfterCommit();
		return ResponseEntity.noContent().build();
	}

	private void recordEvent(ArchivoEvidencia evidence, String action, String username) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo(evidence.getTipoObjetivo());
		event.setEntidadId(evidence.getIdObjetivo());
		event.setAccion(action);
		event.setUsuario(username);
		event.setValorNuevo(evidence.getNombreOriginal());
		event.setNota(evidence.getTipoContenido() + " · " + evidence.getTamano() + " bytes");
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}

	private void requireCommentAccess(String type, String id, Authentication authentication) {
		if (!"COMENTARIO".equalsIgnoreCase(type)) return;
		if (id == null || !id.trim().matches("\\d{1,19}")) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario no encontrado");
		}
		long commentId;
		try {
			commentId = Long.parseLong(id.trim());
		} catch (NumberFormatException invalidId) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario no encontrado");
		}
		var comment = commentRepository.findById(commentId)
				.orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario no encontrado"));
		boolean moderator = mx.gho.trazabilidad.security.RoleScopeAccess
				.hasGlobalOperationalAccess(authentication);
		if (comment.isPrivado() && !moderator) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario no encontrado");
		}
		if ("SEGUIMIENTO_OPERATIVO".equalsIgnoreCase(comment.getTipoObjetivo())) {
			try {
				followupService.requireFollowupAccess(Long.parseLong(comment.getIdObjetivo()), authentication.getName(),
						mx.gho.trazabilidad.security.RoleScopeAccess
								.hasGlobalOperationalAccess(authentication));
			} catch (NumberFormatException invalidId) {
				throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Comentario no encontrado");
			}
		}
	}

	private void requireAuxiliaryEvidenceScope(String type, String id, Authentication authentication) {
		boolean auxiliary = hasRole(authentication, "Auxiliar");
		boolean coordinator = hasRole(authentication, "Coordinador");
		if ((auxiliary || coordinator) && "COMENTARIO".equalsIgnoreCase(type)
				&& isFollowupComment(id)) return;
		if ((auxiliary || coordinator) && !"INSPECCION_FISICA".equalsIgnoreCase(type)) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,
					"Este perfil solo puede consultar evidencia de inspecciones físicas o seguimientos dentro de su alcance.");
		}
	}

	private boolean isFollowupComment(String id) {
		if (id == null || !id.trim().matches("\\d{1,19}")) return false;
		try {
			return commentRepository.findById(Long.parseLong(id.trim()))
					.map(comment -> "SEGUIMIENTO_OPERATIVO".equalsIgnoreCase(comment.getTipoObjetivo()))
					.orElse(false);
		} catch (NumberFormatException invalidId) {
			return false;
		}
	}

	private void requireInspectionAccess(String type, String id, Authentication authentication) {
		if (!"INSPECCION_FISICA".equalsIgnoreCase(type)) return;
		if (id == null || !id.trim().matches("\\d{1,19}")) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Inspección no encontrada");
		}
		long inspectionId;
		try {
			inspectionId = Long.parseLong(id.trim());
		} catch (NumberFormatException invalidId) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Inspección no encontrada");
		}
		var inspection = inspectionRepository.findById(inspectionId)
				.orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Inspección no encontrada"));
		if (mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication)) return;
		if (hasRole(authentication, "Auxiliar")
				&& inspection.getAutor().equalsIgnoreCase(authentication.getName())) {
			terminalAccessService.requireUnitAccess(inspection.getUnidad(), authentication.getName(), false);
			return;
		}
		if (hasRole(authentication, "Coordinador") || hasRole(authentication, "Tecnico")) {
			terminalAccessService.requireUnitAccess(inspection.getUnidad(), authentication.getName(), false);
			if (terminalAccessService.isJefe(authentication.getName())
					&& !terminalAccessService.isResponsibleForJefeTeam(
							terminalAccessService.jefeTeamAliases(authentication.getName()), inspection.getAutor())) {
				throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND,
						"Inspección no encontrada");
			}
			return;
		}
		throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Inspección no encontrada");
	}

	private void requireInterventionAccess(String type, String id, Authentication authentication,
			boolean write, boolean delete) {
		if (!"INTERVENCION".equalsIgnoreCase(type)) return;
		if (id == null || !id.trim().matches("\\d{1,19}")) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Intervención no encontrada");
		}
		long interventionId;
		try {
			interventionId = Long.parseLong(id.trim());
		} catch (NumberFormatException invalidId) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Intervención no encontrada");
		}
		var intervention = interventionRepository.findById(interventionId)
				.orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Intervención no encontrada"));
		boolean administrator = hasRole(authentication, "Administrador");
		boolean supervisor = hasRole(authentication, "Supervisor")
				&& !hasRole(authentication, "Jefe");
		boolean auditor = hasRole(authentication, "Consulta");
		boolean technician = hasRole(authentication, "Tecnico");
		boolean owner = technician && intervention.getTecnico().equalsIgnoreCase(authentication.getName());
		boolean jefeTeamMember = terminalAccessService.isJefe(authentication.getName())
				&& terminalAccessService.isResponsibleForJefeTeam(
						terminalAccessService.jefeTeamAliases(authentication.getName()), intervention.getTecnico());

		if (write) {
			boolean allowed = delete ? administrator : administrator || (owner && !supervisor && !auditor);
			if (!allowed) {
				throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,
						"Solo el técnico responsable puede adjuntar evidencia; únicamente Administración puede eliminarla.");
			}
			return;
		}
		if (!administrator && !supervisor && !auditor && !owner && !jefeTeamMember) {
			throw new org.springframework.web.server.ResponseStatusException(HttpStatus.NOT_FOUND, "Intervención no encontrada");
		}
		if (jefeTeamMember) {
			terminalAccessService.requireUnitAccess(intervention.getUnidad(), authentication.getName(), false);
		}
	}

	private boolean hasRole(Authentication authentication, String role) {
		return authentication != null && authentication.getAuthorities().stream()
				.anyMatch(authority -> authority.getAuthority().equals("ROLE_" + role));
	}
}
