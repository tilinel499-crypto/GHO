package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.CasoIntegridad;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.CasoIntegridadRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class IntegridadCentroApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;
    @Autowired
    private DiscoRepository discoRepository;
    @Autowired
    private CasoIntegridadRepository casoRepository;
    @Autowired
    private EventoOperativoRepository eventoRepository;
    @Autowired
    private UsuarioRepository usuarioRepository;
    @Autowired
    private RolRepository rolRepository;

    @Test
    void supervisorsAssignCasesAndTechniciansCanReviewOnlyTheirOwnCases() throws Exception {
        String suffix = String.valueOf(System.nanoTime());
        String firstTechnician = "integrity-tech-a-" + suffix;
        String secondTechnician = "integrity-tech-b-" + suffix;
        createTechnician(firstTechnician, true);
        createTechnician(secondTechnician, true);
        createTechnician("integrity-tech-inactive-" + suffix, false);
        CasoIntegridad firstCase = createIntegrityCase("INTEGRITY-" + suffix + "-A");
        CasoIntegridad secondCase = createIntegrityCase("INTEGRITY-" + suffix + "-B");
        LocalDate targetDate = LocalDate.now().plusDays(3);

        mockMvc.perform(get("/api/integridad/tecnicos")
                        .header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.username == '%s')]".formatted(firstTechnician)).isNotEmpty())
                .andExpect(jsonPath("$[?(@.username == 'integrity-tech-inactive-%s')]".formatted(suffix)).isEmpty());

        mockMvc.perform(patch("/api/integridad/casos/{id}/asignacion", firstCase.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "integrity-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tecnicoUsername":"%s","fechaObjetivo":"%s"}
                                """.formatted(firstTechnician, targetDate)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tecnicoAsignado").value(firstTechnician))
                .andExpect(jsonPath("$.fechaObjetivo").value(targetDate.toString()))
                .andExpect(jsonPath("$.asignadoPor").value("integrity-supervisor"));

        mockMvc.perform(patch("/api/integridad/casos/{id}/asignacion", secondCase.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "integrity-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tecnicoUsername":"%s","fechaObjetivo":"%s"}
                                """.formatted(secondTechnician, targetDate)))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/integridad/casos")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", firstTechnician))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(firstCase.getId()));

        mockMvc.perform(patch("/api/integridad/casos/{id}/revision", firstCase.getId())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", firstTechnician)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nota":"Se inicia la verificación técnica del hallazgo."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("EN_REVISION"));

        mockMvc.perform(patch("/api/integridad/casos/{id}/revision", secondCase.getId())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", firstTechnician)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nota":"Intento de revisión de un caso asignado a otra persona."}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/integridad/casos/{id}", firstCase.getId())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", firstTechnician)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"RESUELTO","nota":"Intento de resolución sin aprobación."}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/integridad/casos/{id}", firstCase.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "integrity-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"RESUELTO","nota":"Se validó el caso y se documentó su resolución."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RESUELTO"));

        mockMvc.perform(patch("/api/integridad/casos/{id}/asignacion", firstCase.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "integrity-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tecnicoUsername":"%s","fechaObjetivo":"%s"}
                                """.formatted(secondTechnician, targetDate)))
                .andExpect(status().isConflict());

        List<EventoOperativo> events = eventoRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("CASO_INTEGRIDAD", String.valueOf(firstCase.getId()));
        org.junit.jupiter.api.Assertions.assertTrue(events.stream()
                .anyMatch(event -> "CASO_ASIGNADO".equals(event.getAccion())
                        && "integrity-supervisor".equals(event.getUsuario())));
    }

    @Test
    void onlySupervisorsCanAssignAndInactiveTechniciansCannotBeAssigned() throws Exception {
        String suffix = String.valueOf(System.nanoTime());
        String inactiveTechnician = "integrity-tech-inactive-" + suffix;
        createTechnician(inactiveTechnician, false);
        CasoIntegridad caso = createIntegrityCase("INTEGRITY-" + suffix);
        String request = """
                {"tecnicoUsername":"%s","fechaObjetivo":"%s"}
                """.formatted(inactiveTechnician, LocalDate.now().plusDays(1));

        mockMvc.perform(patch("/api/integridad/casos/{id}/asignacion", caso.getId())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", inactiveTechnician)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/integridad/casos/{id}/asignacion", caso.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "integrity-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isBadRequest());
    }

    @Test
    void inconsistentAssignedDiskCreatesReviewableCaseWithoutChangingSourceRecord() throws Exception {
        String suffix = String.valueOf(System.nanoTime());
        long firstDiskId = createDisk("INTEGRITY-A-" + suffix, "legacy-" + suffix);
        Disco disk = discoRepository.findById(firstDiskId).orElseThrow();
        disk.setEtapaCicloVida("Asignado");
        discoRepository.saveAndFlush(disk);

        mockMvc.perform(post("/api/integridad/escaneos")
                        .header("X-Test-Role", "Administrador")
                        .header("X-Test-User", "integrity-admin"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hallazgosDetectados").value(org.hamcrest.Matchers.greaterThan(0)))
                .andExpect(jsonPath("$.casos[?(@.reglaCodigo == 'DISCO_ASIGNADO_SIN_UBICACION')]").isNotEmpty());

        MvcResult cases = mockMvc.perform(get("/api/integridad/casos")
                        .param("estado", "PENDIENTE")
                        .header("X-Test-Role", "Consulta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.reglaCodigo == 'DISCO_ASIGNADO_SIN_UBICACION')]").isNotEmpty())
                .andReturn();
        List<Map<String, Object>> pendingCases = com.jayway.jsonpath.JsonPath.read(
                cases.getResponse().getContentAsString(), "$");
        Number caseId = (Number) pendingCases.stream()
                .filter(item -> "DISCO_ASIGNADO_SIN_UBICACION".equals(item.get("reglaCodigo")))
                .filter(item -> String.valueOf(item.get("entidadId")).equals(String.valueOf(firstDiskId)))
                .map(item -> item.get("id"))
                .findFirst()
                .orElseThrow();

        mockMvc.perform(patch("/api/integridad/casos/{id}", caseId.longValue())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "reviewer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"EN_REVISION","nota":"Se inicia la revisión de la duplicidad."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("EN_REVISION"));

        mockMvc.perform(patch("/api/integridad/casos/{id}", caseId.longValue())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "reviewer")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"RESUELTO","nota":"Se documentó la validación y el registro que conserva la serie."}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RESUELTO"))
                .andExpect(jsonPath("$.resueltoPor").value("reviewer"));

        mockMvc.perform(get("/api/discos/{id}", firstDiskId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.etapaCicloVida").value("Asignado"))
                .andExpect(jsonPath("$.numeroSerie").value("legacy-" + suffix));
    }

    @Test
    void techniciansCannotRunScansOrResolveCases() throws Exception {
        mockMvc.perform(post("/api/integridad/escaneos").header("X-Test-Role", "Tecnico"))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/integridad/casos/999999")
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"RESUELTO","nota":"Intento de resolución no autorizado."}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void auditEventsCaptureRequestOriginAndUserAgentWithoutForwardedHeaders() throws Exception {
        String key = "AUDIT-ORIGIN-" + System.nanoTime();
        MockHttpServletRequestBuilder request = post("/api/discos")
                .header("X-Test-Role", "Administrador")
                .header("X-Test-User", "origin-user")
                .header("User-Agent", "HDO integration test")
                .header("X-Forwarded-For", "198.51.100.77")
                .with(mockRequest -> {
                    mockRequest.setRemoteAddr("203.0.113.18");
                    return mockRequest;
                })
                .contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo"}
                        """.formatted(key, key));
        MvcResult created = mockMvc.perform(request)
                .andExpect(status().isCreated())
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/auditoria")
                        .param("entidadTipo", "DISCO")
                        .param("entidadId", String.valueOf(id.longValue()))
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].ipOrigen").value("203.0.113.18"))
                .andExpect(jsonPath("$[0].agenteUsuario").value("HDO integration test"));

        mockMvc.perform(get("/api/auditoria")
                        .param("entidadTipo", "DISCO")
                        .param("entidadId", String.valueOf(id.longValue()))
                        .header("X-Test-Role", "Consulta"))
                .andExpect(status().isForbidden());
    }

    private long createDisk(String key, String serial) throws Exception {
        MvcResult created = mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"%s","estado":"Nuevo"}
                                """.formatted(key, serial)))
                .andExpect(status().isCreated())
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        return id.longValue();
    }

    private CasoIntegridad createIntegrityCase(String entityId) {
        LocalDateTime now = LocalDateTime.now();
        CasoIntegridad caso = new CasoIntegridad();
        caso.setHuella("fingerprint-" + entityId);
        caso.setReglaCodigo("TEST_INTEGRITY_CASE");
        caso.setSeveridad("ALTA");
        caso.setEntidadTipo("DISCO");
        caso.setEntidadId(entityId);
        caso.setResumen("Caso de integridad para prueba");
        caso.setEstado("PENDIENTE");
        caso.setFechaPrimeraDeteccion(now);
        caso.setUltimaDeteccion(now);
        caso.setOcurrencias(1);
        return casoRepository.saveAndFlush(caso);
    }

    private Usuario createTechnician(String username, boolean active) {
        Rol role = rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol technicianRole = new Rol();
            technicianRole.setNombre("Tecnico");
            technicianRole.setDescripcion("Personal técnico");
            return rolRepository.saveAndFlush(technicianRole);
        });
        Usuario technician = new Usuario();
        technician.setNombre("Técnico " + username);
        technician.setUsername(username);
        technician.setPassword("test-password");
        technician.setRol(role);
        technician.setActivo(active);
        technician.setFechaCreacion(LocalDateTime.now());
        return usuarioRepository.saveAndFlush(technician);
    }
}
