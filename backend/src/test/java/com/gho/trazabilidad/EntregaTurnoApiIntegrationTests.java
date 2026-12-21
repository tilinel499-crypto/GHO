package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EntregaTurnoApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Test
    void createsListsAndAcknowledgesHandoffWithAuthenticatedUsers() throws Exception {
        String created = mockMvc.perform(post("/api/entregas-turno")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "saliente")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "terminal":"Atlacomulco",
                                  "nota":"Revisar primero la unidad 14.",
                                  "pendientes":[
                                    {"tipo":"Orden","folio":"OT-24","titulo":"Revisar grabador","fechaObjetivo":"2026-12-10"}
                                  ]
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estado").value("PENDIENTE"))
                .andExpect(jsonPath("$.creadoPor").value("saliente"))
                .andExpect(jsonPath("$.pendientes[0].folio").value("OT-24"))
                .andReturn().getResponse().getContentAsString();
        Number handoffId = com.jayway.jsonpath.JsonPath.read(created, "$.id");

        mockMvc.perform(get("/api/entregas-turno")
                        .header("X-Test-Role", "Consulta"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(handoffId.intValue()));

        mockMvc.perform(post("/api/entregas-turno/{id}/recibir", handoffId.longValue())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "saliente"))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/entregas-turno/{id}/recibir", handoffId.longValue())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "entrante"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("RECIBIDA"))
                .andExpect(jsonPath("$.recibidoPor").value("entrante"))
                .andExpect(jsonPath("$.fechaRecepcion").isNotEmpty());

        mockMvc.perform(post("/api/entregas-turno/{id}/recibir", handoffId.longValue())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "otro-tecnico"))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/auditoria")
                        .param("entidadTipo", "ENTREGA_TURNO")
                        .param("entidadId", String.valueOf(handoffId))
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.accion == 'ENTREGA_CREADA')]").isNotEmpty())
                .andExpect(jsonPath("$[?(@.accion == 'ENTREGA_RECIBIDA')]").isNotEmpty());
    }

    @Test
    void rejectsEmptyHandoffsAndDisallowsConsultationRoleFromCreating() throws Exception {
        mockMvc.perform(post("/api/entregas-turno")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-Terminal", "Terminal 1")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"terminal":"Terminal 1","nota":"","pendientes":[]}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/entregas-turno")
                        .header("X-Test-Role", "Consulta")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"terminal":"Terminal 1","nota":"Entrega de pendientes","pendientes":[]}
                                """))
                .andExpect(status().isForbidden());
    }
}
