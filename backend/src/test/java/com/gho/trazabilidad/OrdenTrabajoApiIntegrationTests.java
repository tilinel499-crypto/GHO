package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.nullValue;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OrdenTrabajoApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void createsAndClosesAssignedWorkOrderWithAuditHistory() throws Exception {
        String payload = """
                {
                  "titulo": "Inspección de cámara",
                  "activo": "CAM-TEST-02",
                  "activoTipo": "CAMARA",
                  "terminal": "Atlacomulco",
                  "responsable": "Tecnico de turno",
                  "prioridad": "Alta",
                  "fecha": "2026-10-08",
                  "vencimiento": "2026-10-10",
                  "actividades": "Inspección visual",
                  "materiales": "Sin material"
                }
                """;

        String response = mockMvc.perform(post("/api/ordenes-trabajo")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.activo").value("CAM-TEST-02"))
                .andExpect(jsonPath("$.responsable").value("Tecnico de turno"))
                .andExpect(jsonPath("$.estado").value("Pendiente"))
                .andExpect(jsonPath("$.actividades").value("Inspección visual"))
                .andExpect(jsonPath("$.materiales").value("Sin material"))
                .andExpect(jsonPath("$.historial.length()").value(1))
                .andReturn().getResponse().getContentAsString();
        Number orderId = com.jayway.jsonpath.JsonPath.read(response, "$.id");

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/detalle", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"responsable":"Tecnico asignado","actividades":"Inspección visual y prueba de grabación","materiales":"Cable SATA × 1","vencimiento":"2026-10-12"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.responsable").value("Tecnico asignado"))
                .andExpect(jsonPath("$.vencimiento").value("2026-10-12"))
                .andExpect(jsonPath("$.actividades").value("Inspección visual y prueba de grabación"))
                .andExpect(jsonPath("$.materiales").value("Cable SATA × 1"));

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/detalle", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"responsable":"Tecnico asignado","actividades":"","materiales":"","vencimiento":"2026-10-07"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","responsable":"Tecnico de turno","nota":""}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","responsable":"Tecnico de turno","nota":"Trabajo revisado y documentado"}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Bloqueada","responsable":"Tecnico de turno","nota":""}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Bloqueada","responsable":"Tecnico de turno","nota":"Esperando refacción compatible"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("Bloqueada"));

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"En proceso","responsable":"Tecnico de turno","nota":"La refacción llegó y está validada"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("En proceso"))
                .andExpect(jsonPath("$.fechaInicio").isNotEmpty());

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","responsable":"Tecnico de turno","nota":"Trabajo verificado y equipo en operación","resultado":"Volvió a operación"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("Finalizada"))
                .andExpect(jsonPath("$.fechaCierre").isNotEmpty())
                .andExpect(jsonPath("$.resultadoOperativo").value("Volvió a operación"))
                .andExpect(jsonPath("$.historial.length()").value(5));

        mockMvc.perform(patch("/api/ordenes-trabajo/{id}/estado", orderId.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"En proceso","responsable":"Tecnico de turno","nota":"La falla reapareció al validar grabaciones"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("En proceso"))
                .andExpect(jsonPath("$.fechaCierre").value(nullValue()))
                .andExpect(jsonPath("$.historial.length()").value(6))
                .andExpect(jsonPath("$.historial[0].accion").value("REABIERTA"));
    }

    @Test
    void allowsWorkOrderWithoutUnapprovedDueDate() throws Exception {
        mockMvc.perform(post("/api/ordenes-trabajo")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "titulo": "Seguimiento sin plazo automático",
                                  "activo": "ACT-OPTIONAL-DATE-%d",
                                  "terminal": "Terminal de prueba",
                                  "responsable": "Tecnico de turno",
                                  "prioridad": "Media",
                                  "fecha": "2026-10-29"
                                }
                                """.formatted(System.nanoTime())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.vencimiento").value(nullValue()));
    }
}