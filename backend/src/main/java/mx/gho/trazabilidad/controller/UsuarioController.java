package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.dto.response.UsuarioResponse;
import mx.gho.trazabilidad.service.UsuarioService;
import org.springframework.security.access.prepost.PreAuthorize;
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
	@PreAuthorize("hasRole('Administrador')")
	public List<UsuarioResponse> findAll() { return usuarioService.findAll().stream().map(UsuarioResponse::from).toList(); }

	@PostMapping
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse create(@Valid @RequestBody UsuarioRequest request) { return UsuarioResponse.from(usuarioService.create(request)); }

	@PatchMapping("/{id}/activo")
	@PreAuthorize("hasRole('Administrador')")
	public UsuarioResponse setActive(@PathVariable Long id, @RequestParam boolean activo) { return UsuarioResponse.from(usuarioService.setActive(id, activo)); }
}
