package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.MovimientoActivoRequest;
import mx.gho.trazabilidad.dto.response.MovimientoActivoResponse;
import mx.gho.trazabilidad.service.MovimientoActivoService;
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

import java.util.List;

@RestController
@RequestMapping("/api/movimientos")
public class MovimientoActivoController {
	private final MovimientoActivoService movimientoService;

	public MovimientoActivoController(MovimientoActivoService movimientoService) {
		this.movimientoService = movimientoService;
	}

	@GetMapping
	public List<MovimientoActivoResponse> findAll(@RequestParam(required = false) Long discoId) {
		return movimientoService.findAll(discoId);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public MovimientoActivoResponse create(@Valid @RequestBody MovimientoActivoRequest request,
			Authentication authentication) {
		boolean globalAccess = authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch(role -> role.equals("ROLE_Administrador") || role.equals("ROLE_Supervisor"));
		return movimientoService.create(request, authentication.getName(), globalAccess);
	}
}
