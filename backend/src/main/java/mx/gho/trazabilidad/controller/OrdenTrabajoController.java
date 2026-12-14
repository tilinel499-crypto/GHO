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
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import mx.gho.trazabilidad.dto.response.CargaTecnicoResponse;

import java.util.List;

@RestController
@RequestMapping("/api/ordenes-trabajo")
public class OrdenTrabajoController {
	private final OrdenTrabajoService ordenService;
	private final EventoOperativoRepository eventoRepository;

	public OrdenTrabajoController(OrdenTrabajoService ordenService, EventoOperativoRepository eventoRepository) {
		this.ordenService = ordenService;
		this.eventoRepository = eventoRepository;
	}

	@GetMapping
	public List<OrdenTrabajoResponse> findAll() { return ordenService.findAll().stream().map(this::toResponse).toList(); }

	@GetMapping("/{id}")
	public OrdenTrabajoResponse findById(@PathVariable Long id) { return toResponse(ordenService.findById(id)); }

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public OrdenTrabajoResponse create(@Valid @RequestBody OrdenTrabajoRequest request) { return toResponse(ordenService.create(request)); }

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public OrdenTrabajoResponse changeStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request) {
		return toResponse(ordenService.changeStatus(id, request.estado(), request.responsable(), request.nota(), request.resultado()));
	}

	@PatchMapping("/{id}/detalle")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public OrdenTrabajoResponse updateDetails(@PathVariable Long id, @Valid @RequestBody ActualizarDetalleOrdenRequest request) {
		return toResponse(ordenService.updateDetails(id, request));
	}

	private OrdenTrabajoResponse toResponse(OrdenTrabajo order) {
		List<EventoOperativo> events = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("ORDEN_TRABAJO", String.valueOf(order.getId()));
		return OrdenTrabajoResponse.from(order, events);
	}
	@GetMapping ("/resumen/carga-tecnicos")
	@PreAuthorize ("hasAnyRole('Administrador','Supervisor')")
	public List<CargaTecnicoResponse> cargaTecnicos() {
		return ordenService.cargaTecnicos();
	}
}
