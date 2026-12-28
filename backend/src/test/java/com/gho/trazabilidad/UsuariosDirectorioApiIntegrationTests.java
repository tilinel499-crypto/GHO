package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UsuariosDirectorioApiIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private RolRepository rolRepository;
    @Autowired private EventoOperativoRepository eventoRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void administratorCanRenameAndResetPasswordWithoutExposingTheSecret() throws Exception {
        Usuario target = createTechnician("directorio-admin");

        mockMvc.perform(patch("/api/usuarios/{id}/nombre", target.getId())
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Técnico de Terminal Norte"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nombre").value("Técnico de Terminal Norte"))
                .andExpect(jsonPath("$.password").doesNotExist());

        String temporaryPassword = "Temp-Password-2026!";
        MvcResult reset = mockMvc.perform(patch("/api/usuarios/{id}/password", target.getId())
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temporaryPassword":"%s"}
                                """.formatted(temporaryPassword)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(true))
                .andExpect(jsonPath("$.password").doesNotExist())
                .andReturn();

        Usuario updated = usuarioRepository.findById(target.getId()).orElseThrow();
        assertTrue(passwordEncoder.matches(temporaryPassword, updated.getPassword()));
        assertFalse(reset.getResponse().getContentAsString().contains(temporaryPassword));
        List<EventoOperativo> events = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
                "USUARIO", String.valueOf(target.getId()));
        assertTrue(events.stream().anyMatch(event -> "NOMBRE_ACTUALIZADO".equals(event.getAccion())));
        EventoOperativo resetEvent = events.stream()
                .filter(event -> "PASSWORD_RESTABLECIDA".equals(event.getAccion()))
                .findFirst().orElseThrow();
        assertTrue(resetEvent.getValorNuevo() == null && resetEvent.getValorAnterior() == null);
        assertFalse(resetEvent.getNota().contains(temporaryPassword));
    }

    @Test
    void nonAdministratorsCannotRenameOrResetAnotherAccount() throws Exception {
        Usuario target = createTechnician("directorio-denied");

        mockMvc.perform(patch("/api/usuarios/{id}/nombre", target.getId())
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"No autorizado"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/usuarios/{id}/password", target.getId())
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temporaryPassword":"Temp-Password-2026!"}
                                """))
                .andExpect(status().isForbidden());
    }

    private Usuario createTechnician(String username) {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Tecnico");
            created.setDescripcion("Personal técnico");
            return rolRepository.save(created);
        });
        Usuario user = new Usuario();
        user.setNombre("Técnico de prueba");
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode("Initial-Password-2026!"));
        user.setRol(role);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        return usuarioRepository.saveAndFlush(user);
    }
}
