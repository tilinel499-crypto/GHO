package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AutenticacionApiIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private RolRepository rolRepository;
    @Autowired private PasswordEncoder passwordEncoder;

    @Test
    void loginWithInvalidCredentialsReturnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("""
                                {"username":"missing-auth-test-user","password":"invalid","rol":"Tecnico"}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginWithInvalidCredentialsAndNoSelectedProfileReturnsUnauthorized() throws Exception {
        mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("""
                                {"username":"missing-auth-test-user","password":"invalid"}
                                """))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginCreatesSessionAndReturnsAuthenticatedUser() throws Exception {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Tecnico");
            created.setDescripcion("Personal técnico");
            return rolRepository.save(created);
        });
        Usuario user = new Usuario();
        user.setNombre("Técnico de prueba");
        user.setUsername("tech-auth-test");
        user.setPassword(passwordEncoder.encode("PruebaSegura-2026!"));
        user.setRol(role);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        usuarioRepository.save(user);

        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("""
                                {"username":"tech-auth-test","password":"PruebaSegura-2026!"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("tech-auth-test"))
                .andExpect(jsonPath("$.rol").value("Tecnico"))
                .andExpect(jsonPath("$.autenticado").value(true))
                .andReturn();

        mockMvc.perform(get("/api/auth/me").session((org.springframework.mock.web.MockHttpSession) login.getRequest().getSession(false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("tech-auth-test"));
    }

    @Test
    void selectedRoleMustMatchAssignedRoleAndDoesNotCreateSessionOnMismatch() throws Exception {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Tecnico");
            created.setDescripcion("Personal técnico");
            return rolRepository.save(created);
        });
        Usuario user = new Usuario();
        user.setNombre("Técnico de perfil");
        user.setUsername("tech-role-check");
        user.setPassword(passwordEncoder.encode("PruebaSegura-2026!"));
        user.setRol(role);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        usuarioRepository.save(user);

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("""
                                {"username":"tech-role-check","password":"PruebaSegura-2026!","rol":"Gerente"}
                                """))
                .andExpect(status().isUnauthorized())
                .andReturn();

        org.junit.jupiter.api.Assertions.assertNull(result.getRequest().getSession(false));
    }

    @Test
    void temporaryPasswordRequiresChangeBeforeContinuing() throws Exception {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Tecnico");
            created.setDescripcion("Personal técnico");
            return rolRepository.save(created);
        });
        Usuario user = new Usuario();
        user.setNombre("Técnico temporal");
        user.setUsername("tech-password-reset");
        user.setPassword(passwordEncoder.encode("Temp-Password-2026!"));
        user.setRol(role);
        user.setActivo(true);
        user.setDebeCambiarPassword(true);
        user.setFechaCreacion(LocalDateTime.now());
        usuarioRepository.save(user);

        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("""
                                {"username":"tech-password-reset","password":"Temp-Password-2026!"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(true))
                .andReturn();

        mockMvc.perform(post("/api/auth/change-password")
                        .session((org.springframework.mock.web.MockHttpSession) login.getRequest().getSession(false))
                        .contentType("application/json")
                        .content("""
                                {"currentPassword":"Temp-Password-2026!","newPassword":"New-Password-2026!!"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.debeCambiarPassword").value(false));
    }
}