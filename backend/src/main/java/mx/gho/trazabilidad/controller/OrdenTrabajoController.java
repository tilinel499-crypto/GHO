package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CambioEstadoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarDetalleOrdenRequest;
import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.response.OrdenTrabajoResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import mx.gho.trazabilidad.dto.response.CargaTecnicoResponse;

import java.util.List;

@RestController
@RequestMapping("/api/ordenes-trabajo")
public class OrdenTrabajoController {
	private final OrdenTrabajoService ordenService;
	private final EventoOperativoRepository eventoRepository;
	private final TerminalAccessService terminalAccessService;

	public OrdenTrabajoController(OrdenTrabajoService ordenService, EventoOperativoRepository eventoRepository,
			TerminalAccessService terminalAccessService) {
		this.ordenService = ordenService;
		this.eventoRepository = eventoRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	public List<OrdenTrabajoResponse> findAll(Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return ordenService.findAll().stream().filter(order -> canAccess(order, authentication, jefe, teamAliases))
				.map(this::toResponse).toList();
	}

	@GetMapping("/{id}")
	public OrdenTrabajoResponse findById(@PathVariable Long id, Authentication authentication) {
		OrdenTrabajo order = ordenService.findById(id);
		requireAccess(order, authentication);
		return toResponse(order);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador')")
	public OrdenTrabajoResponse create(@Valid @RequestBody OrdenTrabajoRequest request, Authentication authentication) {
		terminalAccessService.requireJefeTeamResponsible(authentication.getName(), request.responsable());
		if (!isNationalAdministrator(authentication)) {
			if (terminalAccessService.requireUserTerminals(authentication.getName()).stream()
					.noneMatch(terminal -> terminal.getNombre().equalsIgnoreCase(request.terminal().trim()))) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Solo puedes crear órdenes para tu terminal.");
			}
		}
		terminalAccessService.requireCoordinatorResponsible(
				authentication.getName(), request.terminal(), request.responsable());
		return toResponse(ordenService.create(request));
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public OrdenTrabajoResponse changeStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request,
			Authentication authentication) {
		requireAccess(ordenService.findById(id), authentication);
		terminalAccessService.requireJefeTeamResponsible(authentication.getName(), request.responsable());
		return toResponse(ordenService.changeStatus(id, request.estado(), request.responsable(), request.nota(), request.resultado()));
	}

	@PatchMapping("/{id}/detalle")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador')")
	public OrdenTrabajoResponse updateDetails(@PathVariable Long id, @Valid @RequestBody ActualizarDetalleOrdenRequest request,
			Authentication authentication) {
		OrdenTrabajo order = ordenService.findById(id);
		requireAccess(order, authentication);
		terminalAccessService.requireJefeTeamResponsible(authentication.getName(), request.responsable());
		terminalAccessService.requireCoordinatorResponsible(
				authentication.getName(), order.getTerminal(), request.responsable());
		return toResponse(ordenService.updateDetails(id, request));
	}

	private boolean canAccess(OrdenTrabajo order, Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return canAccess(order, authentication, jefe, teamAliases);
	}

	private boolean canAccess(OrdenTrabajo order, Authentication authentication, boolean jefe,
			java.util.Set<String> teamAliases) {
		if (isNationalAdministrator(authentication)) return true;
		if (jefe && !terminalAccessService.isResponsibleForJefeTeam(teamAliases, order.getResponsable())) {
			return false;
		}
		return terminalAccessService.requireUserTerminals(authentication.getName()).stream()
				.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(order.getTerminal()));
	}

	private void requireAccess(OrdenTrabajo order, Authentication authentication) {
		if (!canAccess(order, authentication)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden no encontrada");
		}
	}

	private boolean isNationalAdministrator(Authentication authentication) {
		return authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch("ROLE_Administrador"::equals);
	}

	private OrdenTrabajoResponse toResponse(OrdenTrabajo order) {
		List<EventoOperativo> events = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("ORDEN_TRABAJO", String.valueOf(order.getId()));
		return OrdenTrabajoResponse.from(order, events);
	}
	@GetMapping ("/resumen/carga-tecnicos")
	@PreAuthorize ("hasRole('Administrador')")
	public List<CargaTecnicoResponse> cargaTecnicos() {
		return ordenService.cargaTecnicos();
	}
}
