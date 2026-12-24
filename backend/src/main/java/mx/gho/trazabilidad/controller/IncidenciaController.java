package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CambioEstadoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarAnalisisIncidenciaRequest;
import mx.gho.trazabilidad.dto.request.ActualizarSlaIncidenciaRequest;
import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.response.IncidenciaResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.IncidenciaService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/incidencias")
public class IncidenciaController {

	private final IncidenciaService incidenciaService;
	private final EventoOperativoRepository eventoRepository;
	private final DiscoRepository discoRepository;
	private final UnidadRepository unidadRepository;
	private final TerminalAccessService terminalAccessService;

	public IncidenciaController(IncidenciaService incidenciaService, EventoOperativoRepository eventoRepository,
			DiscoRepository discoRepository, UnidadRepository unidadRepository,
			TerminalAccessService terminalAccessService) {
		this.incidenciaService = incidenciaService;
		this.eventoRepository = eventoRepository;
		this.discoRepository = discoRepository;
		this.unidadRepository = unidadRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	public List<IncidenciaResponse> findAll(Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return incidenciaService.findAll().stream()
				.filter(incidence -> canAccess(incidence, authentication, jefe, teamAliases))
				.map(this::toResponse).toList();
	}

	@GetMapping("/{id}")
	public IncidenciaResponse findById(@PathVariable Long id, Authentication authentication) {
		Incidencia incidence = incidenciaService.findById(id);
		requireAccess(incidence, authentication);
		return toResponse(incidence);
	}

	@GetMapping("/por-activo")
	public List<IncidenciaResponse> findByAsset(@RequestParam String tipo, @RequestParam String id,
			Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return incidenciaService.findAll().stream()
				.filter(incidence -> canAccess(incidence, authentication, jefe, teamAliases))
				.filter(item -> tipo.equalsIgnoreCase(item.getActivoTipo()) && id.equals(item.getActivoId()))
				.map(this::toResponse).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse create(@Valid @RequestBody IncidenciaRequest request, Authentication authentication) {
		terminalAccessService.requireJefeTeamResponsible(authentication.getName(), request.responsable());
		if (!isNationalAdministrator(authentication)) {
			if (request.discoId() != null) {
				var disk = discoRepository.findById(request.discoId())
						.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
				terminalAccessService.requireDiskAccess(disk, authentication.getName(), false);
			} else if ("UNIDAD".equalsIgnoreCase(request.activoTipo())) {
				var unit = findUnit(request.activoId())
						.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unidad no encontrada"));
				terminalAccessService.requireUnitAccess(unit, authentication.getName(), false);
			} else {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN,
						"Asocia la incidencia con un disco o unidad de tu terminal.");
			}
		}
		return toResponse(incidenciaService.create(request));
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse changeStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request,
			Authentication authentication) {
		requireAccess(incidenciaService.findById(id), authentication);
		terminalAccessService.requireJefeTeamResponsible(authentication.getName(), request.responsable());
		return toResponse(incidenciaService.changeStatus(id, request.estado(), request.responsable(), request.nota()));
	}

	@PatchMapping("/{id}/sla")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse updateSla(@PathVariable Long id, @Valid @RequestBody ActualizarSlaIncidenciaRequest request,
			Authentication authentication) {
		requireAccess(incidenciaService.findById(id), authentication);
		return toResponse(incidenciaService.updateSla(id, request.slaHoras(), authentication.getName()));
	}

	@PatchMapping("/{id}/analisis")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse updateAnalysis(@PathVariable Long id,
			@Valid @RequestBody ActualizarAnalisisIncidenciaRequest request, Authentication authentication) {
		requireAccess(incidenciaService.findById(id), authentication);
		return toResponse(incidenciaService.updateAnalysis(id, request, authentication.getName()));
	}

	private boolean canAccess(Incidencia incidence, Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return canAccess(incidence, authentication, jefe, teamAliases);
	}

	private boolean canAccess(Incidencia incidence, Authentication authentication, boolean jefe,
			java.util.Set<String> teamAliases) {
		if (isNationalAdministrator(authentication)) return true;
		var terminals = terminalAccessService.requireUserTerminals(authentication.getName());
		if (jefe && !terminalAccessService.isResponsibleForJefeTeam(teamAliases, incidence.getResponsable())) {
			return false;
		}
		if (incidence.getDisco() != null) return terminals.stream()
				.anyMatch(terminal -> terminalAccessService.canAccessDisk(incidence.getDisco(), terminal));
		if (!"UNIDAD".equalsIgnoreCase(incidence.getActivoTipo())) return false;
		return findUnit(incidence.getActivoId())
				.map(unit -> unit.getTerminal() != null && terminals.stream()
						.anyMatch(terminal -> Objects.equals(unit.getTerminal().getId(), terminal.getId())))
				.orElse(false);
	}

	private java.util.Optional<mx.gho.trazabilidad.entity.Unidad> findUnit(String identifier) {
		if (identifier == null || identifier.isBlank()) return java.util.Optional.empty();
		try {
			return unidadRepository.findById(Long.parseLong(identifier.trim()));
		} catch (NumberFormatException ignored) {
			return unidadRepository.findByClave(identifier.trim());
		}
	}

	private void requireAccess(Incidencia incidence, Authentication authentication) {
		if (!canAccess(incidence, authentication)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia no encontrada");
		}
	}

	private boolean isNationalAdministrator(Authentication authentication) {
		return authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch("ROLE_Administrador"::equals);
	}

	private IncidenciaResponse toResponse(Incidencia incidencia) {
		List<EventoOperativo> events = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("INCIDENCIA", String.valueOf(incidencia.getId()));
		return IncidenciaResponse.from(incidencia, List.of(), events);
	}
}
