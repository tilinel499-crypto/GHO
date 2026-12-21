package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearReservaInventarioRequest;
import mx.gho.trazabilidad.dto.request.PoliticaInventarioRequest;
import mx.gho.trazabilidad.dto.response.InventarioResumenResponse;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.service.InventarioService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/inventario")
public class InventarioController {
	private final InventarioService inventoryService;
	private final DiscoRepository discoRepository;
	private final ReservaInventarioRepository reservationRepository;
	private final TerminalAccessService terminalAccessService;

	public InventarioController(InventarioService inventoryService, DiscoRepository discoRepository,
			ReservaInventarioRepository reservationRepository, TerminalAccessService terminalAccessService) {
		this.inventoryService = inventoryService;
		this.discoRepository = discoRepository;
		this.reservationRepository = reservationRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping("/resumen")
	@PreAuthorize("hasRole('Administrador')")
	public InventarioResumenResponse getSummary() {
		return inventoryService.getSummary();
	}

	@PutMapping("/politicas")
	@PreAuthorize("hasRole('Administrador')")
	public InventarioResumenResponse.UbicacionStock savePolicy(@Valid @RequestBody PoliticaInventarioRequest request) {
		return inventoryService.savePolicy(request);
	}

	@PostMapping("/reservas")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public InventarioResumenResponse.Reserva reserve(@Valid @RequestBody CrearReservaInventarioRequest request,
			Authentication authentication) {
		var disk = discoRepository.findById(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), hasGlobalAccess(authentication));
		return inventoryService.reserve(request, authentication.getName());
	}

	@PatchMapping("/reservas/{id}/liberar")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public InventarioResumenResponse.Reserva releaseReservation(@PathVariable Long id, Authentication authentication) {
		var reservation = reservationRepository.findByIdAndEstado(id, "ACTIVA")
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
						"No existe una reserva activa con ese folio"));
		terminalAccessService.requireDiskAccess(reservation.getDisco(), authentication.getName(),
				hasGlobalAccess(authentication));
		return inventoryService.releaseReservation(id, authentication.getName());
	}

	private boolean hasGlobalAccess(Authentication authentication) {
		return authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority)
				.anyMatch("ROLE_Administrador"::equals);
	}
}
