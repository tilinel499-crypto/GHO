package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import mx.gho.trazabilidad.dto.request.ActualizarNombreUsuarioRequest;
import mx.gho.trazabilidad.dto.request.RestablecerPasswordRequest;
import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.dto.response.UsuarioResponse;
import mx.gho.trazabilidad.service.UsuarioService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/usuarios")
public class UsuarioController {

	private final UsuarioService usuarioService;

	public UsuarioController(UsuarioService usuarioService) { this.usuarioService = usuarioService; }

	@GetMapping
	@PreAuthorize("hasAnyRole('Administrador','Coordinador','Jefe','Gerente')")
	public List<UsuarioResponse> findAll(Authentication authentication) {
		return usuarioService.findAll(authentication.getName()).stream().map(UsuarioResponse::from).toList();
	}

	@GetMapping("/roles-disponibles")
	@PreAuthorize("hasAnyRole('Administrador','Coordinador','Jefe')")
	public List<String> availableRoles(Authentication authentication) {
		return usuarioService.availableRoles(authentication.getName());
	}

	@PostMapping
	@PreAuthorize("hasAnyRole('Administrador','Coordinador','Jefe')")
	public UsuarioResponse create(@Valid @RequestBody UsuarioRequest request, Authentication authentication) {
		return UsuarioResponse.from(usuarioService.create(request, authentication.getName()));
	}

	@PatchMapping("/{id}/activo")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse setActive(@PathVariable Long id, @RequestParam boolean activo) { return UsuarioResponse.from(usuarioService.setActive(id, activo)); }

	@PatchMapping("/{id}/terminal")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse assignTerminal(@PathVariable Long id, @Valid @RequestBody AsignarTerminalRequest request,
			org.springframework.security.core.Authentication authentication) {
		return UsuarioResponse.from(usuarioService.assignTerminal(id, request.terminalId(), authentication.getName()));
	}

	@PatchMapping("/{id}/jefe")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse assignJefe(@PathVariable Long id, @Valid @RequestBody AsignarJefeRequest request,
			Authentication authentication) {
		return UsuarioResponse.from(usuarioService.assignJefe(id, request.jefeId(), authentication.getName()));
	}

	@PatchMapping("/{id}/nombre")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse updateName(@PathVariable Long id, @Valid @RequestBody ActualizarNombreUsuarioRequest request,
			Authentication authentication) {
		return UsuarioResponse.from(usuarioService.updateName(id, request.nombre(), authentication.getName()));
	}

	@PatchMapping("/{id}/password")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse resetPassword(@PathVariable Long id, @Valid @RequestBody RestablecerPasswordRequest request,
			Authentication authentication) {
		return UsuarioResponse.from(usuarioService.resetPassword(id, request.temporaryPassword(), authentication.getName()));
	}

	public record AsignarTerminalRequest(@NotNull @Positive Long terminalId) {}
	public record AsignarJefeRequest(@Positive Long jefeId) {}
}
