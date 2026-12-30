package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.dto.response.EventoOperativoResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/auditoria")
public class AuditoriaController {
	private final EventoOperativoRepository repository;
	private final DiscoRepository discoRepository;
	private final UnidadRepository unidadRepository;
	private final OrdenTrabajoRepository ordenTrabajoRepository;
	private final TerminalAccessService terminalAccessService;

	public AuditoriaController(EventoOperativoRepository repository, DiscoRepository discoRepository,
			UnidadRepository unidadRepository, OrdenTrabajoRepository ordenTrabajoRepository,
			TerminalAccessService terminalAccessService) {
		this.repository = repository;
		this.discoRepository = discoRepository;
		this.unidadRepository = unidadRepository;
		this.ordenTrabajoRepository = ordenTrabajoRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Jefe','Coordinador')")
	public List<EventoOperativoResponse> findEvents(
			Authentication authentication,
			@RequestParam(required = false) String entidadTipo,
			@RequestParam(required = false) String entidadId,
			@RequestParam(required = false) String accion,
			@RequestParam(required = false) String usuario,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime desde,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime hasta,
			@RequestParam(defaultValue = "100") int limite) {
		if (desde != null && hasta != null && desde.isAfter(hasta)) {
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.BAD_REQUEST, "El inicio del periodo debe ser anterior al fin");
		}
		int boundedLimit = Math.max(1, Math.min(limite, 500));
		List<EventoOperativoResponse> events = repository.buscarEventos(blankToNull(entidadTipo), blankToNull(entidadId), blankToNull(accion),
				blankToNull(usuario), desde, hasta,
				PageRequest.of(0, boundedLimit)).getContent().stream().map(EventoOperativoResponse::from).toList();
		if (hasGlobalAccess(authentication)) return events;
		List<Terminal> terminals = terminalAccessService.requireUserTerminals(authentication.getName());
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		Set<String> teamAliases = jefe
				? terminalAccessService.jefeTeamAliases(authentication.getName())
				: Set.of();
		return events.stream()
				.filter(event -> !jefe
						|| terminalAccessService.isResponsibleForJefeTeam(teamAliases, event.usuario()))
				.filter(event -> eventInTerminalScope(event, terminals))
				.toList();
	}

	private boolean hasGlobalAccess(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}

	private boolean eventInTerminalScope(EventoOperativoResponse event, List<Terminal> terminals) {
		Long id;
		try { id = Long.parseLong(event.entidadId()); } catch (NumberFormatException exception) { return false; }
		return switch (event.entidadTipo().toUpperCase()) {
			case "DISCO" -> discoRepository.findById(id).map(disk ->
					terminals.stream().anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal))).orElse(false);
			case "UNIDAD" -> unidadRepository.findById(id).map(unit ->
					unit.getTerminal() != null && terminals.stream()
							.anyMatch(terminal -> terminal.getId().equals(unit.getTerminal().getId()))).orElse(false);
			case "ORDEN_TRABAJO" -> ordenTrabajoRepository.findById(id).map(order ->
					order.getTerminal() != null && terminals.stream()
							.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(order.getTerminal()))).orElse(false);
			default -> false;
		};
	}

	private String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
