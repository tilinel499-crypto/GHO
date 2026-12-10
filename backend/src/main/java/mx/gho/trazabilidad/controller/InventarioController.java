package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearReservaInventarioRequest;
import mx.gho.trazabilidad.dto.request.PoliticaInventarioRequest;
import mx.gho.trazabilidad.dto.response.InventarioResumenResponse;
import mx.gho.trazabilidad.service.InventarioService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/inventario")
public class InventarioController {
	private final InventarioService inventoryService;

	public InventarioController(InventarioService inventoryService) {
		this.inventoryService = inventoryService;
	}

	@GetMapping("/resumen")
	public InventarioResumenResponse getSummary() {
		return inventoryService.getSummary();
	}

	@PutMapping("/politicas")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public InventarioResumenResponse.UbicacionStock savePolicy(@Valid @RequestBody PoliticaInventarioRequest request) {
		return inventoryService.savePolicy(request);
	}

	@PostMapping("/reservas")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public InventarioResumenResponse.Reserva reserve(@Valid @RequestBody CrearReservaInventarioRequest request,
			Authentication authentication) {
		return inventoryService.reserve(request, authentication.getName());
	}

	@PatchMapping("/reservas/{id}/liberar")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public InventarioResumenResponse.Reserva releaseReservation(@PathVariable Long id, Authentication authentication) {
		return inventoryService.releaseReservation(id, authentication.getName());
	}
}
