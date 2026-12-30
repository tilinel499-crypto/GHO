package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearSolicitudSoporteRequest;
import mx.gho.trazabilidad.dto.request.DecisionSolicitudSoporteRequest;
import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.response.SolicitudSoporteResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.SolicitudSoporte;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.SolicitudSoporteRepository;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/solicitudes")
@PreAuthorize("isAuthenticated()")
public class SolicitudSoporteController {
	private static final Set<String> PRIORITIES = Set.of("Baja", "Media", "Alta", "Critica", "Crítica");
	private final SolicitudSoporteRepository requestRepository;
	private final DiscoRepository diskRepository;
	private final EventoOperativoRepository eventRepository;
	private final OrdenTrabajoService workOrderService;
	private final TerminalAccessService terminalAccessService;

	public SolicitudSoporteController(SolicitudSoporteRepository requestRepository, DiscoRepository diskRepository,
			EventoOperativoRepository eventRepository, OrdenTrabajoService workOrderService,
			TerminalAccessService terminalAccessService) {
		this.requestRepository = requestRepository;
		this.diskRepository = diskRepository;
		this.eventRepository = eventRepository;
		this.workOrderService = workOrderService;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	@Transactional(readOnly = true)
	public List<SolicitudSoporteResponse> findAll(Authentication authentication) {
		return requestRepository.findAllByOrderByFechaCreacionDesc().stream()
				.filter(request -> canAccessRequest(request, authentication))
				.map(SolicitudSoporteResponse::from).toList();
	}

	@GetMapping("/{id}")
	@Transactional(readOnly = true)
	public SolicitudSoporteResponse findById(@PathVariable Long id, Authentication authentication) {
		SolicitudSoporte request = requireRequest(id);
		if (!canAccessRequest(request, authentication)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud no encontrada");
		}
		return SolicitudSoporteResponse.from(request);
	}

	@PostMapping
	@Transactional
	public org.springframework.http.ResponseEntity<SolicitudSoporteResponse> create(
			@Valid @RequestBody CrearSolicitudSoporteRequest body, Authentication authentication) {
		var disk = diskRepository.findById(body.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado())
				|| "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede solicitar la revisión de un disco retirado o inactivo");
		}
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), isNationalAdministrator(authentication));
		if (!PRIORITIES.contains(body.prioridad())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad no válida");
		}
		SolicitudSoporte request = new SolicitudSoporte();
		request.setTipo("REVISION_DISCO");
		request.setTitulo(body.titulo().trim());
		request.setDescripcion(body.descripcion().trim());
		request.setPrioridad(body.prioridad());
		request.setEstado("PENDIENTE_APROBACION");
		request.setSolicitante(authentication.getName());
		request.setDisco(disk);
		SolicitudSoporte saved = requestRepository.saveAndFlush(request);
		recordEvent(saved, "SOLICITUD_CREADA", null, saved.getEstado(), saved.getTitulo(), authentication.getName());
		return org.springframework.http.ResponseEntity.status(HttpStatus.CREATED).body(SolicitudSoporteResponse.from(saved));
	}

	@PatchMapping("/{id}/decision")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public SolicitudSoporteResponse decide(@PathVariable Long id,
			@Valid @RequestBody DecisionSolicitudSoporteRequest body, Authentication authentication) {
		boolean moderator = mx.gho.trazabilidad.security.RoleScopeAccess
				.hasGlobalOperationalAccess(authentication);
		if (!moderator) throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo Administradores y Supervisores pueden resolver solicitudes");
		SolicitudSoporte request = requestRepository.findByIdForUpdate(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud no encontrada"));
		if (!"PENDIENTE_APROBACION".equals(request.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La solicitud ya fue atendida");
		}
		String decision = body.decision().trim().toUpperCase(java.util.Locale.ROOT);
		if (!Set.of("APROBAR", "RECHAZAR").contains(decision)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La decisión debe ser APROBAR o RECHAZAR");
		}
		String note = body.nota() == null ? "" : body.nota().trim();
		if ("RECHAZAR".equals(decision) && note.length() < 10) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Documenta al menos 10 caracteres para rechazar la solicitud");
		}

		String previous = request.getEstado();
		request.setAprobador(authentication.getName());
		request.setFechaDecision(LocalDateTime.now());
		request.setNotaDecision(note.isBlank() ? null : note);
		if ("APROBAR".equals(decision)) {
			if (body.responsable() == null || body.responsable().isBlank()) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Asigna un responsable para crear la orden de revisión");
			}
			LocalDate dueDate = body.fechaVencimiento();
			if (dueDate != null && dueDate.isBefore(LocalDate.now())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha límite no puede estar en el pasado");
			}
			request.setEstado("APROBADA");
			request.setResponsable(body.responsable().trim());
			request.setFechaVencimiento(dueDate);
			SolicitudSoporte saved = requestRepository.saveAndFlush(request);
			var disk = saved.getDisco();
			String terminal = disk.getTerminalNombre();
			if (terminal == null || terminal.isBlank()) terminal = "Terminal sin registrar";
			var order = workOrderService.create(new OrdenTrabajoRequest(
					"Revisión solicitada · " + disk.getClave(), disk.getClave(), "DISCO", terminal,
					saved.getResponsable(), saved.getPrioridad(), LocalDate.now(), dueDate, null,
					"Solicitud " + folio(saved) + ": " + saved.getTitulo() + ". " + saved.getDescripcion(), null));
			saved.setOrdenTrabajoId(order.getId());
			request = requestRepository.save(saved);
			recordEvent(saved, "SOLICITUD_APROBADA", previous, saved.getEstado(),
					"Orden de trabajo " + order.getId() + " asignada a " + saved.getResponsable(), authentication.getName());
		} else {
			request.setEstado("RECHAZADA");
			request = requestRepository.save(request);
			recordEvent(request, "SOLICITUD_RECHAZADA", previous, request.getEstado(), note, authentication.getName());
		}
		return SolicitudSoporteResponse.from(request);
	}

	private SolicitudSoporte requireRequest(Long id) {
		return requestRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud no encontrada"));
	}

	private boolean canAccessRequest(SolicitudSoporte request, Authentication authentication) {
		if (isNationalAdministrator(authentication)) return true;
		var disk = request.getDisco();
		boolean terminalAccess = disk != null && terminalAccessService.requireUserTerminals(authentication.getName()).stream()
				.anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal));
		if (!terminalAccess) return false;
		if (!terminalAccessService.isJefe(authentication.getName())) return true;
		var teamAliases = terminalAccessService.jefeTeamAliases(authentication.getName());
		return terminalAccessService.isResponsibleForJefeTeam(teamAliases, request.getSolicitante())
				|| terminalAccessService.isResponsibleForJefeTeam(teamAliases, request.getResponsable());
	}

	private boolean isNationalAdministrator(Authentication authentication) {
		return authentication != null && authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch("ROLE_Administrador"::equals);
	}

	private String folio(SolicitudSoporte request) {
		return "GH-SOL-" + String.format("%06d", request.getId());
	}

	private void recordEvent(SolicitudSoporte request, String action, String before, String after,
			String note, String username) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("SOLICITUD");
		event.setEntidadId(String.valueOf(request.getId()));
		event.setAccion(action);
		event.setUsuario(username);
		event.setValorAnterior(before);
		event.setValorNuevo(after);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventRepository.save(event);
	}
}
