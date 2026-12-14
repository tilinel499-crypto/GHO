package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.RevisionRequest;
import mx.gho.trazabilidad.dto.response.RevisionResponse;
import mx.gho.trazabilidad.service.RevisionService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/revisiones")
public class RevisionController {
	private final RevisionService revisionService;

	public RevisionController(RevisionService revisionService) {
		this.revisionService = revisionService;
	}

	@GetMapping
	public List<RevisionResponse> findAll(@RequestParam(required = false) Long discoId) {
		return revisionService.findAll(discoId);
	}

	@GetMapping("/{id}")
	public RevisionResponse findById(@PathVariable Long id) {
		return revisionService.findById(id);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RevisionResponse create(@Valid @RequestBody RevisionRequest request, Authentication authentication) {
		return revisionService.create(request, authentication.getName());
	}
}
