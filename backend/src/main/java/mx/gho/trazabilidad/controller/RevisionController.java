package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.RevisionRequest;
import mx.gho.trazabilidad.dto.response.RevisionResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.service.RevisionService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/revisiones")
public class RevisionController {
	private final RevisionService revisionService;
	private final DiscoRepository discoRepository;
	private final TerminalAccessService terminalAccessService;

	public RevisionController(RevisionService revisionService, DiscoRepository discoRepository,
			TerminalAccessService terminalAccessService) {
		this.revisionService = revisionService;
		this.discoRepository = discoRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	public List<RevisionResponse> findAll(@RequestParam(required = false) Long discoId, Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return revisionService.findAll(discoId).stream()
				.filter(revision -> canAccess(revision, authentication, jefe, teamAliases))
				.toList();
	}

	@GetMapping("/{id}")
	public RevisionResponse findById(@PathVariable Long id, Authentication authentication) {
		RevisionResponse revision = revisionService.findById(id);
		requireAccess(revision, authentication);
		return revision;
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RevisionResponse create(@Valid @RequestBody RevisionRequest request, Authentication authentication) {
		Disco disk = discoRepository.findById(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), isNationalAdministrator(authentication));
		return revisionService.create(request, authentication.getName());
	}

	private boolean canAccess(RevisionResponse revision, Authentication authentication) {
		boolean jefe = terminalAccessService.isJefe(authentication.getName());
		var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(authentication.getName()) : java.util.Set.<String>of();
		return canAccess(revision, authentication, jefe, teamAliases);
	}

	private boolean canAccess(RevisionResponse revision, Authentication authentication, boolean jefe,
			java.util.Set<String> teamAliases) {
		if (isNationalAdministrator(authentication)) return true;
		if (jefe && !terminalAccessService.isResponsibleForJefeTeam(teamAliases, revision.responsable())) {
			return false;
		}
		List<mx.gho.trazabilidad.entity.Terminal> assignedTerminals =
				terminalAccessService.requireUserTerminals(authentication.getName());
		if (revision.terminalCaptura() != null && !revision.terminalCaptura().isBlank()) {
			return assignedTerminals.stream()
					.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(revision.terminalCaptura()));
		}
		return discoRepository.findById(revision.discoId())
				.map(disk -> assignedTerminals.stream()
						.anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal)))
				.orElse(false);
	}

	private void requireAccess(RevisionResponse revision, Authentication authentication) {
		if (!canAccess(revision, authentication)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Revisión no encontrada");
		}
	}

	private boolean isNationalAdministrator(Authentication authentication) {
		return authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch("ROLE_Administrador"::equals);
	}
}
