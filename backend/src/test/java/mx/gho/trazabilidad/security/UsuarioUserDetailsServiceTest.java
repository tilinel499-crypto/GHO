package mx.gho.trazabilidad.security;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UsuarioUserDetailsServiceTest {
    @Mock private UsuarioRepository usuarioRepository;

    @Test
    void jefeObtainsGlobalOperationalAuthorities() {
        Set<String> authorities = authoritiesFor("Jefe");

        assertTrue(authorities.contains("ROLE_Jefe"));
        assertTrue(authorities.contains("ROLE_Supervisor"));
        assertTrue(authorities.contains("ROLE_Tecnico"));
    }

    @Test
    void gerenteObtainsReadOnlyReportAuthority() {
        Set<String> authorities = authoritiesFor("Gerente");

        assertTrue(authorities.contains("ROLE_Gerente"));
        assertTrue(authorities.contains("ROLE_Consulta"));
        assertTrue(authorities.contains("ROLE_Supervisor"));
        assertTrue(authorities.contains("ROLE_Tecnico"));
    }

    private Set<String> authoritiesFor(String roleName) {
        Rol role = new Rol();
        role.setNombre(roleName);
        Usuario user = new Usuario();
        user.setUsername("account");
        user.setPassword("encoded-password");
        user.setRol(role);
        user.setActivo(true);
        when(usuarioRepository.findByUsername("account")).thenReturn(Optional.of(user));

        UserDetails details = new UsuarioUserDetailsService(usuarioRepository).loadUserByUsername("account");
        return details.getAuthorities().stream()
                .map(authority -> authority.getAuthority())
                .collect(Collectors.toSet());
    }
}
