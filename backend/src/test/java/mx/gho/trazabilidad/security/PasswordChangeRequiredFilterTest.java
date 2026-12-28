package mx.gho.trazabilidad.security;

import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class PasswordChangeRequiredFilterTest {
    private final UsuarioRepository usuarioRepository = mock(UsuarioRepository.class);
    private final PasswordChangeRequiredFilter filter = new PasswordChangeRequiredFilter(usuarioRepository);

    @AfterEach
    void clearAuthentication() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void blocksProtectedApiRequestsUntilTemporaryPasswordIsChanged() throws Exception {
        Usuario user = new Usuario();
        user.setDebeCambiarPassword(true);
        when(usuarioRepository.findByUsername("temporary-user")).thenReturn(Optional.of(user));
        authenticate();
        AtomicBoolean continued = new AtomicBoolean();

        MockHttpServletResponse response = invokeFilter("GET", "/api/discos", continued);

        assertEquals(403, response.getStatus());
        assertTrue(response.getContentAsString().contains("Debes cambiar tu contraseña"));
        assertFalse(continued.get());
        verify(usuarioRepository).findByUsername("temporary-user");
    }

    @Test
    void allowsPasswordChangeEndpointBeforeCheckingAccountFlag() throws Exception {
        authenticate();
        AtomicBoolean continued = new AtomicBoolean();

        MockHttpServletResponse response = invokeFilter("POST", "/api/auth/change-password", continued);

        assertEquals(200, response.getStatus());
        assertTrue(continued.get());
        verifyNoInteractions(usuarioRepository);
    }

    @Test
    void allowsProtectedRequestsAfterFlagHasBeenCleared() throws Exception {
        Usuario user = new Usuario();
        when(usuarioRepository.findByUsername("temporary-user")).thenReturn(Optional.of(user));
        authenticate();
        AtomicBoolean continued = new AtomicBoolean();

        MockHttpServletResponse response = invokeFilter("GET", "/api/discos", continued);

        assertEquals(200, response.getStatus());
        assertTrue(continued.get());
    }

    private void authenticate() {
        SecurityContextHolder.getContext().setAuthentication(
                UsernamePasswordAuthenticationToken.authenticated("temporary-user", null,
                        List.of(new SimpleGrantedAuthority("ROLE_Tecnico"))));
    }

    private MockHttpServletResponse invokeFilter(String method, String path, AtomicBoolean continued) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(method, path);
        request.setServletPath(path);
        MockHttpServletResponse response = new MockHttpServletResponse();
        filter.doFilter(request, response, (servletRequest, servletResponse) -> continued.set(true));
        return response;
    }
}
