package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.MovimientoActivoRequest;
import mx.gho.trazabilidad.dto.response.MovimientoActivoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.service.MovimientoActivoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/movimientos")
public class MovimientoActivoController {
	private final MovimientoActivoService movimientoService;
	private final DiscoRepository discoRepository;
	private final TerminalAccessService terminalAccessService;

	public MovimientoActivoController(MovimientoActivoService movimientoService, DiscoRepository discoRepository,
			TerminalAccessService terminalAccessService) {
		this.movimientoService = movimientoService;
		this.discoRepository = discoRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	public List<MovimientoActivoResponse> findAll(@RequestParam(required = false) Long discoId,
			Authentication authentication) {
		List<MovimientoActivoResponse> movements = movimientoService.findAll(discoId);
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		if (hasGlobalAccess(authentication)) return movements;
		var terminals = terminalAccessService.requireUserTerminals(authentication.getName());
		List<Disco> candidates = new ArrayList<>();
		for (var terminal : terminals) {
			candidates.addAll(discoRepository.findByTerminalActualId(terminal.getId()));
			candidates.addAll(discoRepository.findByUnidadActual_Terminal_Id(terminal.getId()));
			candidates.addAll(discoRepository.findByTerminalNombreIgnoreCase(terminal.getNombre()));
		}
		Set<Long> accessibleDiskIds = new HashSet<>();
		for (Disco disk : candidates) {
			if (terminals.stream().anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal))) {
				accessibleDiskIds.add(disk.getId());
			}
		}
		Set<String> teamAliases = jefe
				? terminalAccessService.jefeTeamAliases(authentication.getName())
				: Set.of();
		return movements.stream()
				.filter(movement -> accessibleDiskIds.contains(movement.discoId()))
				.filter(movement -> !jefe
						|| terminalAccessService.isResponsibleForJefeTeam(teamAliases, movement.responsable()))
				.toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	public MovimientoActivoResponse create(@Valid @RequestBody MovimientoActivoRequest request,
			Authentication authentication) {
		boolean globalAccess = hasGlobalAccess(authentication);
		return movimientoService.create(request, authentication.getName(), globalAccess);
	}

	private boolean hasGlobalAccess(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}
}
