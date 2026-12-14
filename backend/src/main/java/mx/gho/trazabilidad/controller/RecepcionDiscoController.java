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

import java.util.List;

@RestController
@RequestMapping("/api/recepciones-discos")
public class RecepcionDiscoController {
	private final RecepcionDiscoService receptionService;

	public RecepcionDiscoController(RecepcionDiscoService receptionService) {
		this.receptionService = receptionService;
	}

	@GetMapping
	public List<RecepcionDiscoResponse> findAll() {
		return receptionService.findAll().stream().map(RecepcionDiscoResponse::from).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse create(@Valid @RequestBody RecepcionDiscoRequest request) {
		return RecepcionDiscoResponse.from(receptionService.create(request));
	}

	@PatchMapping("/{id}/checklist")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse updateChecklist(@PathVariable Long id,
			@Valid @RequestBody ActualizarChecklistRecepcionRequest request, Authentication authentication) {
		return RecepcionDiscoResponse.from(receptionService.updateChecklist(id, request, authentication.getName()));
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public RecepcionDiscoResponse changeStatus(@PathVariable Long id,
			@Valid @RequestBody ActualizarEstadoRecepcionRequest request) {
		return RecepcionDiscoResponse.from(receptionService.changeStatus(id, request));
	}
}
