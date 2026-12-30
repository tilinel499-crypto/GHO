package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.containsString;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class SeguimientoOperativoApiIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private OrdenTrabajoRepository workOrderRepository;
    @Autowired private EventoOperativoRepository eventRepository;

    @Test
    void createsAuditableFollowupAndAllowsScopedConversation() throws Exception {
        OrdenTrabajo order = new OrdenTrabajo();
        order.setTitulo("Revisar unidad de prueba");
        order.setActivo("BUS-OPERATIVO-1");
        order.setTerminal("Terminal de prueba");
        order.setResponsable("tecnico-centro");
        order.setPrioridad("Media");
        order.setEstado("Pendiente");
        order.setFecha(LocalDate.now());
        order.setFechaCreacion(LocalDateTime.now());
        order = workOrderRepository.saveAndFlush(order);

        String followup = mockMvc.perform(post("/api/seguimientos-operativos")
                        .header("X-Test-User", "admin-centro")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoObjetivo": "ORDEN_TRABAJO",
                                  "idObjetivo": "%d",
                                  "categoria": "Mantenimiento",
                                  "prioridad": "Alta",
                                  "responsable": "tecnico-centro"
                                }
                                """.formatted(order.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.terminal").value("Terminal de prueba"))
                .andExpect(jsonPath("$.estado").value("Pendiente"))
                .andReturn().getResponse().getContentAsString();
        long followupId = com.fasterxml.jackson.databind.json.JsonMapper.builder().build()
                .readTree(followup).get("id").asLong();

        mockMvc.perform(post("/api/seguimientos-operativos")
                        .header("X-Test-User", "admin-centro")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipoObjetivo": "ORDEN_TRABAJO",
                                  "idObjetivo": "%d",
                                  "categoria": "Mantenimiento",
                                  "prioridad": "Alta",
                                  "responsable": "tecnico-centro"
                                }
                                """.formatted(order.getId())))
                .andExpect(status().isConflict());

        mockMvc.perform(patch("/api/seguimientos-operativos/{id}", followupId)
                        .header("X-Test-User", "admin-centro")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "categoria": "Mantenimiento",
                                  "prioridad": "Critica",
                                  "estado": "En proceso",
                                  "responsable": "tecnico-centro",
                                  "nota": "Se inició la atención"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("En proceso"));
        assertTrue(eventRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
                        "SEGUIMIENTO_OPERATIVO", String.valueOf(followupId)).stream()
                .anyMatch(event -> event.getValorNuevo() != null
                        && event.getValorNuevo().contains("prioridad: Critica")
                        && event.getValorNuevo().contains("responsable: tecnico-centro")));

        mockMvc.perform(post("/api/comentarios")
                        .header("X-Test-User", "admin-centro")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "tipo": "SEGUIMIENTO_OPERATIVO",
                                  "id": "%d",
                                  "contenido": "Revisión compartida por el equipo"
                                }
                                """.formatted(followupId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contenido").value(containsString("Revisión compartida")));

        mockMvc.perform(get("/api/comentarios")
                        .header("X-Test-User", "admin-centro")
                        .header("X-Test-Role", "Administrador")
                        .param("tipo", "SEGUIMIENTO_OPERATIVO")
                        .param("id", String.valueOf(followupId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].contenido").value(containsString("Revisión compartida")));
    }
}
