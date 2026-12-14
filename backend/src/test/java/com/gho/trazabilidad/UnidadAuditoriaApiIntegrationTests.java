package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class UnidadAuditoriaApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UnidadRepository unidadRepository;

    @Autowired
    private EventoOperativoRepository eventRepository;

    @Test
    void createsUpdatesAndDeactivatesUnitWithPersistentAuditEvents() throws Exception {
        String key = "BUS-AUDIT-" + System.nanoTime();
        mockMvc.perform(post("/api/unidades")
                        .header("X-Test-Role", "Administrador")
                        .header("X-Test-User", "unit-admin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","nombre":"Autobús de pruebas","motivo":"Alta aprobada en inventario"}
                                """.formatted(key)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clave").value(key))
                .andExpect(jsonPath("$.activo").value(true))
                .andExpect(jsonPath("$.fechaCreacion").isNotEmpty());

        Unidad unit = unidadRepository.findByClave(key).orElseThrow();
        mockMvc.perform(put("/api/unidades/{id}", unit.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "unit-supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Autobús de pruebas actualizado","activo":false,"motivo":"Unidad fuera de servicio"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clave").value(key))
                .andExpect(jsonPath("$.nombre").value("Autobús de pruebas actualizado"))
                .andExpect(jsonPath("$.estado").value("INACTIVA"))
                .andExpect(jsonPath("$.activo").value(false));

        mockMvc.perform(get("/api/unidades"))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(key))));

        mockMvc.perform(get("/api/auditoria")
                        .param("entidadTipo", "UNIDAD")
                        .param("entidadId", unit.getId().toString())
                        .param("accion", "DESACTIVADA")
                        .param("usuario", "unit-supervisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].accion").value("UNIDAD_DESACTIVADA"))
                .andExpect(jsonPath("$[0].valorAnterior").value(containsString("ACTIVA")))
                .andExpect(jsonPath("$[0].valorNuevo").value(containsString("INACTIVA")))
                .andExpect(jsonPath("$[0].nota").value("Unidad fuera de servicio"));

        org.junit.jupiter.api.Assertions.assertEquals(2,
                eventRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("UNIDAD", unit.getId().toString()).size());
        org.junit.jupiter.api.Assertions.assertTrue(unidadRepository.findById(unit.getId()).isPresent());
    }

    @Test
    void rejectsUnitCreationForTechnicianAndDuplicateKey() throws Exception {
        String key = "BUS-UNIQUE-" + System.nanoTime();
        mockMvc.perform(post("/api/unidades")
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","nombre":"Unidad restringida","motivo":"Alta autorizada"}
                                """.formatted(key)))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/unidades")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","nombre":"Unidad original","motivo":"Alta autorizada"}
                                """.formatted(key)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/unidades")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","nombre":"Unidad duplicada","motivo":"Alta repetida"}
                                """.formatted(key)))
                .andExpect(status().isConflict());
    }
}
