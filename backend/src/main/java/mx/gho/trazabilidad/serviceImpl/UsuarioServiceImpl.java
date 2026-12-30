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
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class UsuarioServiceImpl implements UsuarioService {
	private static final List<String> ADMIN_CREATABLE_ROLES = List.of(
			"Administrador", "Coordinador", "Tecnico", "Auxiliar", "Jefe", "Gerente");
	private static final List<String> CHIEF_CREATABLE_ROLES = List.of(
			"Tecnico", "Auxiliar", "Gerente", "Coordinador");
	private static final List<String> COORDINATOR_CREATABLE_ROLES = List.of("Tecnico", "Auxiliar");
	private static final Set<String> TERMINAL_SCOPED_ROLES = Set.of(
			"Supervisor", "Tecnico", "Auxiliar", "Coordinador", "Jefe", "Gerente", "Consulta");
	private static final Set<String> TERMINAL_REQUIRED_ROLES = Set.of(
			"Tecnico", "Auxiliar", "Coordinador", "Jefe");
	private static final Set<String> CHIEF_MANAGED_ROLES = Set.of(
			"Tecnico", "Auxiliar", "Gerente", "Coordinador");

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
		if ("Jefe".equals(role)) return usuarioRepository.findAllByJefe_IdOrderByNombreAsc(requester.getId());
		if ("Gerente".equals(role)) return supervisedUsers(requester);
		throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes permiso para consultar cuentas.");
	}

	private List<Usuario> supervisedUsers(Usuario manager) {
		ArrayDeque<Usuario> pending = new ArrayDeque<>(
				usuarioRepository.findAllByJefe_IdOrderByNombreAsc(manager.getId()));
		Set<Long> visited = new HashSet<>();
		List<Usuario> supervised = new ArrayList<>();
		while (!pending.isEmpty()) {
			Usuario report = pending.removeFirst();
			if (report.getId() != null && !visited.add(report.getId())) continue;
			supervised.add(report);
			usuarioRepository.findAllByJefe_IdOrderByNombreAsc(report.getId()).forEach(pending::add);
		}
		return supervised;
	}

	@Override
	@Transactional(readOnly = true)
	public List<String> availableRoles(String requesterUsername) {
		Usuario requester = requireRequester(requesterUsername);
		String role = requester.getRol().getNombre();
		List<String> allowedRoles = "Administrador".equals(role)
				? ADMIN_CREATABLE_ROLES
				: "Jefe".equals(role) ? CHIEF_CREATABLE_ROLES
						: "Coordinador".equals(role) ? COORDINATOR_CREATABLE_ROLES : List.of();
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
		if (!"Administrador".equals(request.rol().trim())) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"El alta sin sesión administrativa solo está permitida para el administrador inicial.");
		}
		String username = request.username().trim();
		if (usuarioRepository.findByUsername(username).isPresent()) throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de usuario ya existe");
		Rol role = rolRepository.findByNombre(request.rol().trim()).orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Rol no encontrado"));
		Terminal terminal = resolveTerminalForRole(role.getNombre(), request.terminalId());
		return saveNewUser(request, role, terminal, null);
	}

	@Override
	public Usuario create(UsuarioRequest request, String requesterUsername) {
		Usuario requester = requireRequester(requesterUsername);
		String requesterRole = requester.getRol().getNombre();
		String requestedRole = request.rol().trim();
		List<String> allowedRoles = "Administrador".equals(requesterRole)
				? ADMIN_CREATABLE_ROLES
				: "Jefe".equals(requesterRole) ? CHIEF_CREATABLE_ROLES
						: "Coordinador".equals(requesterRole) ? COORDINATOR_CREATABLE_ROLES : List.of();
		if (!allowedRoles.contains(requestedRole)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"No tienes permiso para crear una cuenta con ese perfil.");
		}

		Terminal terminal;
		Usuario jefe = null;
		if ("Coordinador".equals(requesterRole)) {
			terminal = requireAssignedTerminal(requester);
			if (request.terminalId() != null && !terminal.getId().equals(request.terminalId())) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN,
						"Solo puedes crear cuentas para tu terminal asignada.");
			}
			if (requester.getJefe() != null) {
				jefe = validateChiefAssignment(requester.getJefe().getId(), requestedRole, terminal);
			}
		} else if ("Jefe".equals(requesterRole)) {
			terminal = resolveChiefTerminal(requester, request.terminalId());
			jefe = requester;
		} else if (request.jefeId() != null && CHIEF_MANAGED_ROLES.contains(requestedRole)) {
			if (request.terminalId() == null) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Asigna una terminal para vincular esta cuenta a un Jefe.");
			}
			terminal = resolveActiveTerminal(request.terminalId());
			jefe = validateChiefAssignment(request.jefeId(), requestedRole, terminal);
		} else {
			terminal = resolveTerminalForRole(requestedRole, request.terminalId());
		}

		String username = request.username().trim();
		if (usuarioRepository.findByUsername(username).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de usuario ya existe");
		}
		Rol role = findOrCreateRole(requestedRole);
		return saveNewUser(request, role, terminal, jefe);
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
		if (user.getJefe() != null) {
			validateChiefAssignment(user.getJefe().getId(), user.getRol().getNombre(), next);
		}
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

	@Override
	public Usuario assignJefe(Long id, Long jefeId, String changedBy) {
		Usuario user = findById(id);
		Usuario previous = user.getJefe();
		Usuario next = jefeId == null ? null : validateChiefAssignment(
				jefeId, user.getRol().getNombre(), user.getTerminal());
		user.setJefe(next);
		Usuario saved = usuarioRepository.saveAndFlush(user);

		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("USUARIO");
		event.setEntidadId(String.valueOf(saved.getId()));
		event.setAccion("JEFE_ASIGNADO");
		event.setUsuario(changedBy);
		event.setValorAnterior(previous == null ? null : previous.getUsername());
		event.setValorNuevo(next == null ? null : next.getUsername());
		event.setNota("Responsable regional de " + saved.getUsername() + " actualizado");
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

	private Terminal resolveChiefTerminal(Usuario chief, Long terminalId) {
		List<Terminal> assigned = new java.util.ArrayList<>();
		if (chief.getTerminal() != null) assigned.add(chief.getTerminal());
		chief.getTerminalesACargo().forEach(terminal -> {
			if (assigned.stream().noneMatch(current -> current.getId().equals(terminal.getId()))) {
				assigned.add(terminal);
			}
		});
		assigned.removeIf(terminal -> !terminal.isActivo());
		if (assigned.isEmpty()) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"La cuenta Jefe no tiene terminales activas asignadas.");
		}
		Terminal chosen = terminalId == null
				? assigned.size() == 1 ? assigned.get(0) : null
				: assigned.stream().filter(terminal -> terminal.getId().equals(terminalId)).findFirst().orElse(null);
		if (chosen == null) {
			throw new ResponseStatusException(terminalId == null ? HttpStatus.BAD_REQUEST : HttpStatus.FORBIDDEN,
					terminalId == null ? "Selecciona una de tus terminales asignadas."
							: "Solo puedes crear cuentas para una terminal asignada a tu cargo.");
		}
		if (chosen.getRegion() == null || !chosen.getRegion().isActiva()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Administración debe asignar una región activa a la terminal antes de crear personal.");
		}
		return chosen;
	}

	private Usuario validateChiefAssignment(Long jefeId, String staffRole, Terminal terminal) {
		if (!CHIEF_MANAGED_ROLES.contains(staffRole)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Solo Técnico, Auxiliar, Gerente y Coordinador pueden vincularse a un Jefe.");
		}
		Usuario chief = usuarioRepository.findById(jefeId)
				.filter(Usuario::isActivo)
				.filter(user -> user.getRol() != null && "Jefe".equals(user.getRol().getNombre()))
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Selecciona una cuenta Jefe activa."));
		if (terminal == null || !hasAssignedTerminal(chief, terminal)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"El personal y su Jefe deben compartir una terminal asignada al Jefe.");
		}
		if (terminal.getRegion() == null || !terminal.getRegion().isActiva()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"La terminal debe tener una región activa asignada.");
		}
		return chief;
	}

	private boolean hasAssignedTerminal(Usuario chief, Terminal terminal) {
		if (chief.getTerminal() != null && chief.getTerminal().getId().equals(terminal.getId())) return true;
		return chief.getTerminalesACargo().stream().anyMatch(assigned -> assigned.getId().equals(terminal.getId()));
	}

	private Terminal resolveTerminalForRole(String role, Long terminalId) {
		if ("Gerente".equals(role)) {
			return resolveActiveTerminal(terminalId);
		}
		if (TERMINAL_REQUIRED_ROLES.contains(role)) {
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

	private Usuario saveNewUser(UsuarioRequest request, Rol role, Terminal terminal, Usuario jefe) {
		Usuario user = new Usuario();
		user.setNombre(request.nombre().trim());
		user.setUsername(request.username().trim());
		user.setPassword(passwordEncoder.encode(request.password()));
		user.setDebeCambiarPassword(true);
		user.setRol(role);
		user.setTerminal(terminal);
		user.setJefe(jefe);
		user.setActivo(true);
		user.setFechaCreacion(LocalDateTime.now());
		return usuarioRepository.save(user);
	}

	@Override
	public Usuario updateName(Long id, String nombre, String changedBy) {
		Usuario user = findById(id);
		String updatedName = nombre.trim();
		String previousName = user.getNombre();
		if (previousName.equals(updatedName)) return user;
		user.setNombre(updatedName);
		Usuario saved = usuarioRepository.saveAndFlush(user);
		recordAccountEvent(saved, "NOMBRE_ACTUALIZADO", changedBy, previousName, updatedName,
				"Nombre visible de la cuenta actualizado");
		return saved;
	}

	@Override
	public Usuario resetPassword(Long id, String temporaryPassword, String changedBy) {
		Usuario user = findById(id);
		user.setPassword(passwordEncoder.encode(temporaryPassword));
		user.setDebeCambiarPassword(true);
		Usuario saved = usuarioRepository.saveAndFlush(user);
		recordAccountEvent(saved, "PASSWORD_RESTABLECIDA", changedBy, null, null,
				"Se asignó contraseña temporal; el usuario debe cambiarla al iniciar sesión");
		return saved;
	}

	@Override
	public Usuario changeOwnPassword(String username, String currentPassword, String newPassword) {
		Usuario user = requireRequester(username);
		if (!passwordEncoder.matches(currentPassword, user.getPassword())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La contraseña actual no es correcta.");
		}
		if (passwordEncoder.matches(newPassword, user.getPassword())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"La nueva contraseña debe ser distinta de la contraseña temporal.");
		}
		user.setPassword(passwordEncoder.encode(newPassword));
		user.setDebeCambiarPassword(false);
		Usuario saved = usuarioRepository.saveAndFlush(user);
		recordAccountEvent(saved, "PASSWORD_CAMBIADA", username, null, null,
				"El usuario actualizó su contraseña");
		return saved;
	}

	private void recordAccountEvent(Usuario user, String action, String actor,
			String previousValue, String newValue, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("USUARIO");
		event.setEntidadId(String.valueOf(user.getId()));
		event.setAccion(action);
		event.setUsuario(actor);
		event.setValorAnterior(previousValue);
		event.setValorNuevo(newValue);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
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

}
