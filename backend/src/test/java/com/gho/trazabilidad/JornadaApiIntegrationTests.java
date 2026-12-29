package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class JornadaApiIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UsuarioRepository usuarioRepository;
    @Autowired private RolRepository rolRepository;
    @Autowired private TerminalRepository terminalRepository;

    @Test
    void employeeCanStartAndFinishTheirOwnWorkday() throws Exception {
        String username = "jornada-" + UUID.randomUUID();

        mockMvc.perform(post("/api/jornadas/iniciar")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", username)
                        .header("X-Test-Terminal", "Jornada Norte"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.enJornada").value(true))
                .andExpect(jsonPath("$.inicioActual").isNotEmpty());

        mockMvc.perform(post("/api/jornadas/iniciar")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", username)
                        .header("X-Test-Terminal", "Jornada Norte"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/jornadas/finalizar")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", username)
                        .header("X-Test-Terminal", "Jornada Norte"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enJornada").value(false))
                .andExpect(jsonPath("$.registros[0].fin").isNotEmpty());
    }

    @Test
    void jefeCanSeeOnlyStaffFromAssignedTerminals() throws Exception {
        String suffix = UUID.randomUUID().toString();
        Terminal north = terminal("Jornada Norte");
        Terminal south = terminal("Jornada Sur");
        String jefeUsername = "jornada-jefe-" + suffix;
        mockMvc.perform(get("/api/jornadas/equipo")
                        .header("X-Test-Role", "Jefe")
                        .header("X-Test-User", jefeUsername)
                        .header("X-Test-Terminal", north.getNombre()))
                .andExpect(status().isOk());
        Usuario jefe = usuarioRepository.findByUsername(jefeUsername).orElseThrow();
        createStaff("jornada-norte-" + suffix, north, jefe);
        createStaff("jornada-sur-" + suffix, south, jefe);

        mockMvc.perform(get("/api/jornadas/equipo")
                        .header("X-Test-Role", "Jefe")
                        .header("X-Test-User", jefeUsername)
                        .header("X-Test-Terminal", north.getNombre()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].username", hasItem("jornada-norte-" + suffix)))
                .andExpect(jsonPath("$[*].username", not(hasItem("jornada-sur-" + suffix))));
    }

    private Terminal terminal(String name) {
        return terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(name).orElseGet(() -> {
            Terminal terminal = new Terminal();
            terminal.setNombre(name);
            terminal.setUbicacion(name);
            terminal.setEstado("Activa");
            terminal.setActivo(true);
            terminal.setFechaCreacion(LocalDateTime.now());
            return terminalRepository.saveAndFlush(terminal);
        });
    }

    private void createStaff(String username, Terminal terminal, Usuario jefe) {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Tecnico");
            created.setDescripcion("Personal técnico");
            return rolRepository.save(created);
        });
        Usuario user = new Usuario();
        user.setNombre(username);
        user.setUsername(username);
        user.setPassword("test-only-password");
        user.setRol(role);
        user.setTerminal(terminal);
        user.setJefe(jefe);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        usuarioRepository.saveAndFlush(user);
    }
}
