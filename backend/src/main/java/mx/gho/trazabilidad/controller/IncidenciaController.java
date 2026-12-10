package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CambioEstadoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarAnalisisIncidenciaRequest;
import mx.gho.trazabilidad.dto.request.ActualizarSlaIncidenciaRequest;
import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.response.IncidenciaResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.service.IncidenciaService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/incidencias")
public class IncidenciaController {

	private final IncidenciaService incidenciaService;
	private final EventoOperativoRepository eventoRepository;

	public IncidenciaController(IncidenciaService incidenciaService, EventoOperativoRepository eventoRepository) {
		this.incidenciaService = incidenciaService;
		this.eventoRepository = eventoRepository;
	}

	@GetMapping
	public List<IncidenciaResponse> findAll() {
		return incidenciaService.findAll().stream().map(this::toResponse).toList();
	}

	@GetMapping("/{id}")
	public IncidenciaResponse findById(@PathVariable Long id) {
		return toResponse(incidenciaService.findById(id));
	}

	@GetMapping("/por-activo")
	public List<IncidenciaResponse> findByAsset(@RequestParam String tipo, @RequestParam String id) {
		return incidenciaService.findAll().stream()
				.filter(item -> tipo.equalsIgnoreCase(item.getActivoTipo()) && id.equals(item.getActivoId()))
				.map(this::toResponse).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse create(@Valid @RequestBody IncidenciaRequest request) {
		return toResponse(incidenciaService.create(request));
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse changeStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request) {
		return toResponse(incidenciaService.changeStatus(id, request.estado(), request.responsable(), request.nota()));
	}

	@PatchMapping("/{id}/sla")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse updateSla(@PathVariable Long id, @Valid @RequestBody ActualizarSlaIncidenciaRequest request,
			Authentication authentication) {
		return toResponse(incidenciaService.updateSla(id, request.slaHoras(), authentication.getName()));
	}

	@PatchMapping("/{id}/analisis")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public IncidenciaResponse updateAnalysis(@PathVariable Long id,
			@Valid @RequestBody ActualizarAnalisisIncidenciaRequest request, Authentication authentication) {
		return toResponse(incidenciaService.updateAnalysis(id, request, authentication.getName()));
	}

	private IncidenciaResponse toResponse(Incidencia incidencia) {
		List<EventoOperativo> events = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("INCIDENCIA", String.valueOf(incidencia.getId()));
		return IncidenciaResponse.from(incidencia, List.of(), events);
	}
}
