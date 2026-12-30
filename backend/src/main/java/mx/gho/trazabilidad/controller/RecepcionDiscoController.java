package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarEstadoRecepcionRequest;
import mx.gho.trazabilidad.dto.request.ActualizarChecklistRecepcionRequest;
import mx.gho.trazabilidad.dto.request.RecepcionDiscoRequest;
import mx.gho.trazabilidad.dto.response.RecepcionDiscoResponse;
import mx.gho.trazabilidad.service.RecepcionDiscoService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/recepciones-discos")
@PreAuthorize("isAuthenticated()")
public class RecepcionDiscoController {
	private final RecepcionDiscoService receptionService;
	private final TerminalAccessService terminalAccessService;

	public RecepcionDiscoController(RecepcionDiscoService receptionService, TerminalAccessService terminalAccessService) {
		this.receptionService = receptionService;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	public List<RecepcionDiscoResponse> findAll(Authentication authentication) {
		List<mx.gho.trazabilidad.entity.RecepcionDisco> receptions = receptionService.findAll();
		if (hasGlobalAccess(authentication)) return receptions.stream().map(RecepcionDiscoResponse::from).toList();
		var terminals = terminalAccessService.requireUserTerminals(authentication.getName());
		var teamAliases = terminalAccessService.jefeTeamAliases(authentication.getName());
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		return receptions.stream()
				.filter(receipt -> terminals.stream()
						.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(receipt.getTerminal())))
				.filter(receipt -> !jefe || terminalAccessService.isResponsibleForJefeTeam(teamAliases, receipt.getRecibidoPor()))
				.map(RecepcionDiscoResponse::from)
				.toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse create(@Valid @RequestBody RecepcionDiscoRequest request, Authentication authentication) {
		return RecepcionDiscoResponse.from(receptionService.create(request, authentication.getName(), hasGlobalAccess(authentication)));
	}

	@PatchMapping("/{id}/checklist")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse updateChecklist(@PathVariable Long id,
			@Valid @RequestBody ActualizarChecklistRecepcionRequest request, Authentication authentication) {
		return RecepcionDiscoResponse.from(receptionService.updateChecklist(id, request, authentication.getName(),
				hasGlobalAccess(authentication)));
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse changeStatus(@PathVariable Long id,
			@Valid @RequestBody ActualizarEstadoRecepcionRequest request, Authentication authentication) {
		return RecepcionDiscoResponse.from(receptionService.changeStatus(id, request, authentication.getName(), hasGlobalAccess(authentication)));
	}

	private boolean hasGlobalAccess(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}
}
