package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.UsuarioRequest;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.service.UsuarioService;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class UsuarioServiceImpl implements UsuarioService {
	private final UsuarioRepository usuarioRepository;
	private final RolRepository rolRepository;
	private final PasswordEncoder passwordEncoder;

	public UsuarioServiceImpl(UsuarioRepository usuarioRepository, RolRepository rolRepository, PasswordEncoder passwordEncoder) {
		this.usuarioRepository = usuarioRepository;
		this.rolRepository = rolRepository;
		this.passwordEncoder = passwordEncoder;
	}

	@Override
	@Transactional(readOnly = true)
	public List<Usuario> findAll() { return usuarioRepository.findAll(); }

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
		Usuario user = new Usuario();
		user.setNombre(request.nombre().trim());
		user.setUsername(username);
		user.setPassword(passwordEncoder.encode(request.password()));
		user.setRol(role);
		user.setActivo(true);
		user.setFechaCreacion(LocalDateTime.now());
		return usuarioRepository.save(user);
	}

	@Override
	public Usuario setActive(Long id, boolean active) {
		Usuario user = findById(id);
		user.setActivo(active);
		return usuarioRepository.save(user);
	}
}
