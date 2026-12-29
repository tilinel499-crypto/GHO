package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.entity.EscalamientoSla;
import mx.gho.trazabilidad.entity.PoliticaSla;
import mx.gho.trazabilidad.repository.EscalamientoSlaRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.PoliticaSlaRepository;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import mx.gho.trazabilidad.service.SlaManagementService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SlaApiIntegrationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private IncidenciaRepository incidenciaRepository;
    @Autowired private OrdenTrabajoRepository ordenRepository;
    @Autowired private PoliticaSlaRepository policyRepository;
    @Autowired private EscalamientoSlaRepository escalationRepository;
    @Autowired private SlaManagementService slaService;
    @Autowired private OrdenTrabajoService orderService;

    @Test
    void policiesHaveNoDefaultsAndOnlyAdministratorsCanChangeThem() throws Exception {
        mockMvc.perform(get("/api/sla/politicas").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/sla/politicas").header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].activo").value(false))
                .andExpect(jsonPath("$[0].respuestaMinutos").value(org.hamcrest.Matchers.nullValue()));

        mockMvc.perform(get("/api/sla/politicas").header("X-Test-Role", "Tecnico"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/sla/politicas").header("X-Test-Role", "Jefe"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/sla/politicas/Alta")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"respuestaMinutos\":null,\"resolucionMinutos\":null,\"activo\":true}"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/sla/politicas/Alta")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"respuestaMinutos\":30,\"resolucionMinutos\":120,\"activo\":true}"))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/sla/politicas/Alta")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"respuestaMinutos\":30,\"resolucionMinutos\":120,\"activo\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(true))
                .andExpect(jsonPath("$.respuestaMinutos").value(30));

        PoliticaSla activePolicy = policyRepository.findByPrioridadIgnoreCase("Alta").orElseThrow();
        LocalDateTime originalActivation = LocalDateTime.now().minusHours(2).withNano(0);
        activePolicy.setFechaActivacion(originalActivation);
        policyRepository.saveAndFlush(activePolicy);
        mockMvc.perform(put("/api/sla/politicas/Alta")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"respuestaMinutos\":45,\"resolucionMinutos\":180,\"activo\":true}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fechaActivacion").value(originalActivation.toString()));
    }

    @Test
    void criticalIncidentCreatesOneLinkedOrderWithoutAnUnapprovedDeadline() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "activoTipo": "CAMARA",
                                  "activoId": "CAM-SLA-CRITICAL",
                                  "tipo": "Falla crítica",
                                  "descripcion": "Pérdida completa de grabación",
                                  "prioridad": "Crítica",
                                  "responsable": "Técnico de turno"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.fechaCreacion").isNotEmpty())
                .andExpect(jsonPath("$.fechaPrimeraRespuesta").value(org.hamcrest.Matchers.nullValue()))
                .andReturn();
        Number createdId = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        long incidentId = createdId.longValue();

        Incidencia incident = incidenciaRepository.findById(incidentId).orElseThrow();
        var order = ordenRepository.findFirstByIncidenciaIdOrderByIdAsc(incidentId).orElseThrow();
        assertEquals("Critica", order.getPrioridad());
        assertEquals("Pendiente", order.getEstado());
        assertNull(order.getVencimiento());
        assertEquals(incident.getActivoId(), order.getActivo());

        orderService.createForCriticalIncident(incident);
        assertEquals(1, ordenRepository.findAll().stream()
                .filter(item -> item.getIncidenciaId() != null && item.getIncidenciaId() == incidentId).count());

        mockMvc.perform(get("/api/ordenes-trabajo/{id}", order.getId())
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incidenciaId").value(incidentId));
    }

    @Test
    void escalatesOverdueResponseAndResolutionOnlyOnce() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "activoTipo": "CAMARA",
                                  "activoId": "CAM-SLA-OVERDUE",
                                  "tipo": "Sin señal",
                                  "descripcion": "La cámara dejó de transmitir",
                                  "prioridad": "Alta",
                                  "responsable": "Técnico SLA"
                                }
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        Number createdId = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        long incidentId = createdId.longValue();

        Incidencia incident = incidenciaRepository.findById(incidentId).orElseThrow();
        incident.setFechaCreacion(LocalDateTime.now().minusHours(2));
        incident.setSlaHoras(1);
        incidenciaRepository.saveAndFlush(incident);

        PoliticaSla policy = policyRepository.findByPrioridadIgnoreCase("Alta").orElseGet(PoliticaSla::new);
        policy.setPrioridad("Alta");
        policy.setRespuestaMinutos(1);
        policy.setResolucionMinutos(240);
        policy.setActivo(true);
        policy.setFechaActivacion(LocalDateTime.now().minusMinutes(10));
        policy.setActualizadoPor("test");
        policy.setFechaActualizacion(LocalDateTime.now());
        policyRepository.saveAndFlush(policy);

        slaService.scanForEscalations();
        slaService.scanForEscalations();

        assertEquals(2, escalationRepository.countByEntidadTipoAndEntidadId("INCIDENCIA", String.valueOf(incidentId)));
        mockMvc.perform(get("/api/sla/escalamientos").header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());

        mockMvc.perform(patch("/api/incidencias/{id}/estado", incidentId)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"estado\":\"En proceso\",\"responsable\":\"Técnico SLA\",\"nota\":\"Diagnóstico iniciado\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fechaPrimeraRespuesta").isNotEmpty());
    }

    @Test
    void jefeCanViewEscalationsOnlyForAssignedTerminals() throws Exception {
        escalation("INCIDENCIA", "jefe-owned", "Norte");
        escalation("INCIDENCIA", "other-terminal", "Sur");
        escalationRepository.flush();

        mockMvc.perform(get("/api/sla/escalamientos")
                        .header("X-Test-Role", "Jefe")
                        .header("X-Test-User", "chief-sla")
                        .header("X-Test-Terminal", "Norte"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].terminal").value("Norte"));
    }

    private void escalation(String type, String entityId, String terminal) {
        EscalamientoSla escalation = new EscalamientoSla();
        escalation.setEntidadTipo(type);
        escalation.setEntidadId(entityId);
        escalation.setFase("RESPUESTA");
        escalation.setPrioridad("Alta");
        escalation.setFechaObjetivo(LocalDateTime.now().minusHours(1));
        escalation.setFechaEscalamiento(LocalDateTime.now());
        escalation.setResponsable("Técnico de prueba");
        escalation.setTerminal(terminal);
        escalation.setDetalle("Escalamiento de prueba");
        escalationRepository.save(escalation);
    }
}
