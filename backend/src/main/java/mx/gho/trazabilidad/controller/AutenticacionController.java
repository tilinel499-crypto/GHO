package mx.gho.trazabilidad.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.BootstrapAdminRequest;
import mx.gho.trazabilidad.dto.request.CambiarPasswordRequest;
import mx.gho.trazabilidad.dto.request.AutenticacionRequest;
import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.dto.response.AutenticacionResponse;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.service.UsuarioService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.security.MessageDigest;

@RestController
@RequestMapping("/api/auth")
public class AutenticacionController {

	private final AuthenticationManager authenticationManager;
	private final SecurityContextRepository securityContextRepository;
	private final UsuarioRepository usuarioRepository;
	private final RolRepository rolRepository;
	private final UsuarioService usuarioService;
	private final PasswordEncoder passwordEncoder;
	private final String bootstrapKey;

	public AutenticacionController(AuthenticationManager authenticationManager, SecurityContextRepository securityContextRepository, UsuarioRepository usuarioRepository, RolRepository rolRepository, UsuarioService usuarioService, PasswordEncoder passwordEncoder, @Value("${app.security.bootstrap-key:}") String bootstrapKey) {
		this.authenticationManager = authenticationManager;
		this.securityContextRepository = securityContextRepository;
		this.usuarioRepository = usuarioRepository;
		this.rolRepository = rolRepository;
		this.usuarioService = usuarioService;
		this.passwordEncoder = passwordEncoder;
		this.bootstrapKey = bootstrapKey;
	}

	@GetMapping("/csrf")
	public CsrfToken csrf(CsrfToken token) { return token; }

	@PostMapping("/bootstrap-admin")
	@Transactional
	public AutenticacionResponse bootstrapAdmin(@Valid @RequestBody BootstrapAdminRequest request) {
		if (bootstrapKey.isBlank() || !MessageDigest.isEqual(bootstrapKey.getBytes(), request.bootstrapKey().getBytes())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Bootstrap no habilitado o clave no válida");
		}
		if (usuarioRepository.count() > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "El administrador inicial ya fue creado");
		Rol role = rolRepository.findByNombre("Administrador").orElseGet(() -> {
			Rol created = new Rol();
			created.setNombre("Administrador");
			created.setDescripcion("Administración de la plataforma");
			return rolRepository.save(created);
		});
		UsuarioRequest userRequest = new UsuarioRequest(request.nombre(), request.username(), request.password(), role.getNombre(), null);
		Usuario user = usuarioService.create(userRequest);
		return AutenticacionResponse.from(user);
	}

	@PostMapping("/login")
	public AutenticacionResponse login(@Valid @RequestBody AutenticacionRequest request, HttpServletRequest servletRequest, HttpServletResponse servletResponse) {
		Authentication authentication;
		try {
			authentication = authenticationManager.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(request.username(), request.password()));
		} catch (AuthenticationException exception) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario, contraseña o perfil incorrectos.");
		}
		Usuario user = usuarioRepository.findByUsername(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario, contraseña o perfil incorrectos."));
		if (request.rol() != null && !request.rol().equals(user.getRol().getNombre())) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Usuario, contraseña o perfil incorrectos.");
		}
		HttpSession session = servletRequest.getSession(true);
		servletRequest.changeSessionId();
		SecurityContext context = SecurityContextHolder.createEmptyContext();
		context.setAuthentication(authentication);
		SecurityContextHolder.setContext(context);
		securityContextRepository.saveContext(context, servletRequest, servletResponse);
		return AutenticacionResponse.from(user);
	}

	@GetMapping("/me")
	public AutenticacionResponse current(Authentication authentication) {
		if (authentication == null || !authentication.isAuthenticated()) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
		Usuario user = usuarioRepository.findByUsername(authentication.getName())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
		return AutenticacionResponse.from(user);
	}

	@PostMapping("/change-password")
	public AutenticacionResponse changePassword(@Valid @RequestBody CambiarPasswordRequest request,
			Authentication authentication) {
		if (authentication == null || !authentication.isAuthenticated()) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
		}
		return AutenticacionResponse.from(usuarioService.changeOwnPassword(
				authentication.getName(), request.currentPassword(), request.newPassword()));
	}

	@PostMapping("/logout")
	public void logout(HttpServletRequest request, HttpServletResponse response) {
		SecurityContextHolder.clearContext();
		HttpSession session = request.getSession(false);
		if (session != null) session.invalidate();
		response.setHeader("Clear-Site-Data", "\"cache\", \"cookies\", \"storage\"");
	}
}
