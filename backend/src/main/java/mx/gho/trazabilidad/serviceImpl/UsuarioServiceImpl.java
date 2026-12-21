package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.service.UsuarioService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class UsuarioServiceImpl implements UsuarioService {
	private static final List<String> ADMIN_CREATABLE_ROLES = List.of(
			"Administrador", "Supervisor", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Gerente", "Consulta");
	private static final List<String> TERMINAL_MANAGER_CREATABLE_ROLES = List.of("Tecnico", "Auxiliar");
	private static final Set<String> TERMINAL_SCOPED_ROLES = Set.of(
			"Supervisor", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Gerente", "Consulta");

	private final UsuarioRepository usuarioRepository;
	private final RolRepository rolRepository;
	private final TerminalRepository terminalRepository;
	private final EventoOperativoRepository eventoRepository;
	private final PasswordEncoder passwordEncoder;

	public UsuarioServiceImpl(UsuarioRepository usuarioRepository, RolRepository rolRepository,
			TerminalRepository terminalRepository, EventoOperativoRepository eventoRepository,
			PasswordEncoder passwordEncoder) {
		this.usuarioRepository = usuarioRepository;
		this.rolRepository = rolRepository;
		this.terminalRepository = terminalRepository;
		this.eventoRepository = eventoRepository;
		this.passwordEncoder = passwordEncoder;
	}

	@Override
	@Transactional(readOnly = true)
	public List<Usuario> findAll() { return usuarioRepository.findAll(); }

	@Override
	@Transactional(readOnly = true)
	public List<Usuario> findAll(String requesterUsername) {
		Usuario requester = requireRequester(requesterUsername);
		String role = requester.getRol().getNombre();
		if ("Administrador".equals(role)) return usuarioRepository.findAll();
		if ("Coordinador".equals(role)) {
			Terminal terminal = requireAssignedTerminal(requester);
			return usuarioRepository.findAllByTerminal_IdOrderByNombreAsc(terminal.getId());
		}
		if ("Jefe".equals(role)) {
			List<Long> terminalIds = requesterTerminals(requester).stream().map(Terminal::getId).toList();
			if (terminalIds.isEmpty()) throw missingAssignedTerminal();
			return usuarioRepository.findAllByTerminal_IdInOrderByNombreAsc(terminalIds);
		}
		throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permiso para consultar cuentas.");
	}

	@Override
	@Transactional(readOnly = true)
	public List<String> availableRoles(String requesterUsername) {
		Usuario requester = requireRequester(requesterUsername);
		List<String> allowedRoles = "Administrador".equals(requester.getRol().getNombre())
				? ADMIN_CREATABLE_ROLES
				: Set.of("Coordinador", "Jefe").contains(requester.getRol().getNombre())
						? TERMINAL_MANAGER_CREATABLE_ROLES
						: List.of();
		if (allowedRoles.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permiso para dar de alta cuentas.");
		}
		return allowedRoles;
	}

	@Override
	@Transactional(readOnly = true)
	public Usuario findById(Long id) { return usuarioRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Usuario no encontrado")); }

	@Override
	public Usuario save(Usuario usuario) { return usuarioRepository.save(usuario); }

	@Override
	public Usuario update(Long id, Usuario usuario) {
		Usuario current = findById(id);
		current.setNombre(usuario.getNombre());
		current.setRol(usuario.getRol());
		current.setActivo(usuario.isActivo());
		return usuarioRepository.save(current);
	}

	@Override
	public void delete(Long id) { usuarioRepository.delete(findById(id)); }

	@Override
	@Transactional(readOnly = true)
	public Usuario findByUsername(String username) { return usuarioRepository.findByUsername(username).orElse(null); }

	@Override
	public Usuario create(UsuarioRequest request) {
		String username = request.username().trim();
		if (usuarioRepository.findByUsername(username).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de usuario ya existe");
		Rol role = rolRepository.findByNombre(request.rol().trim()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rol no encontrado"));
		Terminal terminal = resolveTerminalForRole(role.getNombre(), request.terminalId());
		return saveNewUser(request, role, terminal);
	}

	@Override
	public Usuario create(UsuarioRequest request, String requesterUsername) {
		Usuario requester = requireRequester(requesterUsername);
		String requesterRole = requester.getRol().getNombre();
		String requestedRole = request.rol().trim();
		List<String> allowedRoles = "Administrador".equals(requesterRole)
				? ADMIN_CREATABLE_ROLES
				: Set.of("Coordinador", "Jefe").contains(requesterRole)
						? TERMINAL_MANAGER_CREATABLE_ROLES
						: List.of();
		if (!allowedRoles.contains(requestedRole)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"No tienes permiso para crear una cuenta con ese perfil.");
		}

		Terminal terminal;
		if ("Coordinador".equals(requesterRole)) {
			terminal = requireAssignedTerminal(requester);
			if (request.terminalId() != null && !terminal.getId().equals(request.terminalId())) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN,
						"Solo puedes crear cuentas para tu terminal asignada.");
			}
		} else if ("Jefe".equals(requesterRole)) {
			List<Terminal> managedTerminals = requesterTerminals(requester);
			if (managedTerminals.isEmpty()) throw missingAssignedTerminal();
			terminal = request.terminalId() == null
					? managedTerminals.get(0)
					: managedTerminals.stream()
							.filter(item -> item.getId().equals(request.terminalId()))
							.findFirst()
							.orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
									"Solo puedes crear cuentas para terminales a tu cargo."));
		} else {
			terminal = resolveTerminalForRole(requestedRole, request.terminalId());
		}

		String username = request.username().trim();
		if (usuarioRepository.findByUsername(username).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de usuario ya existe");
		}
		Rol role = findOrCreateRole(requestedRole);
		return saveNewUser(request, role, terminal);
	}

	@Override
	public Usuario setActive(Long id, boolean active) {
		Usuario user = findById(id);
		user.setActivo(active);
		return usuarioRepository.save(user);
	}

	@Override
	public Usuario assignTerminal(Long id, Long terminalId, String changedBy) {
		Usuario user = findById(id);
		if (!TERMINAL_SCOPED_ROLES.contains(user.getRol().getNombre())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Este perfil tiene acceso global y no requiere asignación a una terminal.");
		}
		Terminal previous = user.getTerminal();
		Terminal next = resolveActiveTerminal(terminalId);
		user.setTerminal(next);
		Usuario saved = usuarioRepository.saveAndFlush(user);

		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("USUARIO");
		event.setEntidadId(String.valueOf(saved.getId()));
		event.setAccion("TERMINAL_ASIGNADA");
		event.setUsuario(changedBy);
		event.setValorAnterior(previous == null ? null : previous.getNombre());
		event.setValorNuevo(next.getNombre());
		event.setNota("Terminal operativa de la cuenta " + saved.getUsername() + " actualizada");
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
		return saved;
	}

	private Terminal resolveActiveTerminal(Long terminalId) {
		if (terminalId == null) return null;
		Terminal terminal = terminalRepository.findById(terminalId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada"));
		if (!terminal.isActivo()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede asignar una terminal inactiva.");
		}
		return terminal;
	}

	private Terminal resolveTerminalForRole(String role, Long terminalId) {
		if (TERMINAL_SCOPED_ROLES.contains(role)) {
			if (terminalId == null) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Asigna una terminal a esta cuenta.");
			}
			return resolveActiveTerminal(terminalId);
		}
		if (terminalId != null) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Los perfiles con acceso global no se asignan a una terminal.");
		}
		return null;
	}

	private Usuario saveNewUser(UsuarioRequest request, Rol role, Terminal terminal) {
		Usuario user = new Usuario();
		user.setNombre(request.nombre().trim());
		user.setUsername(request.username().trim());
		user.setPassword(passwordEncoder.encode(request.password()));
		user.setRol(role);
		user.setTerminal(terminal);
		user.setActivo(true);
		user.setFechaCreacion(LocalDateTime.now());
		return usuarioRepository.save(user);
	}

	private Rol findOrCreateRole(String roleName) {
		return rolRepository.findByNombre(roleName).orElseGet(() -> {
			Rol role = new Rol();
			role.setNombre(roleName);
			return rolRepository.save(role);
		});
	}

	private Usuario requireRequester(String username) {
		return usuarioRepository.findByUsername(username)
				.filter(user -> user.getRol() != null && user.isActivo())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
						"No se pudo validar el perfil de la cuenta que realiza esta acción."));
	}

	private Terminal requireAssignedTerminal(Usuario user) {
		if (user.getTerminal() == null || !user.getTerminal().isActivo()) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"La cuenta coordinadora no tiene una terminal activa asignada.");
		}
		return user.getTerminal();
	}

	private List<Terminal> requesterTerminals(Usuario user) {
		java.util.LinkedHashMap<Long, Terminal> terminals = new java.util.LinkedHashMap<>();
		if (user.getTerminal() != null) terminals.put(user.getTerminal().getId(), user.getTerminal());
		user.getTerminalesACargo().forEach(terminal -> terminals.put(terminal.getId(), terminal));
		return List.copyOf(terminals.values());
	}

	private ResponseStatusException missingAssignedTerminal() {
		return new ResponseStatusException(HttpStatus.FORBIDDEN,
				"La cuenta no tiene terminales asignadas. Solicita una asignación a Administración.");
	}
}
