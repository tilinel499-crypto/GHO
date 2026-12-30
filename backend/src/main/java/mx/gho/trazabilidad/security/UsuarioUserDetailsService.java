package mx.gho.trazabilidad.security;

import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.Set;

@Service
public class UsuarioUserDetailsService implements UserDetailsService {
    private final UsuarioRepository usuarioRepository;

    public UsuarioUserDetailsService(UsuarioRepository usuarioRepository) {
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public UserDetails loadUserByUsername(String username) throws UsernameNotFoundException {
        Usuario usuario = usuarioRepository.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("Credenciales no válidas"));
        if (!usuario.isActivo() || usuario.getRol() == null) throw new UsernameNotFoundException("Credenciales no válidas");
        Set<String> authorities = new LinkedHashSet<>();
        String role = usuario.getRol().getNombre();
        authorities.add("ROLE_" + role);
        switch (role) {
            case "Coordinador" -> authorities.add("ROLE_Tecnico");
            case "Jefe" -> {
                authorities.add("ROLE_Supervisor");
                authorities.add("ROLE_Tecnico");
            }
            case "Gerente" -> {
                if (usuario.getJefe() == null) authorities.add("ROLE_Supervisor");
                authorities.add("ROLE_Tecnico");
                authorities.add("ROLE_Consulta");
            }
            default -> { }
        }
        return User.withUsername(usuario.getUsername())
                .password(usuario.getPassword())
                .authorities(authorities.stream().map(SimpleGrantedAuthority::new).toList())
                .disabled(!usuario.isActivo())
                .build();
    }
}