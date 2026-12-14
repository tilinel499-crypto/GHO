package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class IncidenciaApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void createsGenericAssetIncidentAndTracksStatusChanges() throws Exception {
        String payload = """
                {
                  "activoTipo": "CAMARA",
                  "activoId": "CAM-TEST-01",
                  "tipo": "Perdida de video",
                  "descripcion": "La cámara no transmite señal",
                  "prioridad": "Alta",
                  "responsable": "Tecnico de turno",
                  "slaHoras": 24
                }
                """;

        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.activoTipo").value("CAMARA"))
                .andExpect(jsonPath("$.activoId").value("CAM-TEST-01"))
                .andExpect(jsonPath("$.discoId").doesNotExist())
                .andExpect(jsonPath("$.slaHoras").value(24))
                .andExpect(jsonPath("$.estado").value("Abierto"))
                .andExpect(jsonPath("$.historial.length()").value(1))
                .andReturn();

        Number createdId = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");
        long id = createdId.longValue();

        mockMvc.perform(patch("/api/incidencias/{id}/estado", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"En proceso","responsable":"Tecnico de turno","nota":"Diagnostico en sitio"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("En proceso"))
                .andExpect(jsonPath("$.fechaPrimeraRespuesta").isNotEmpty())
                .andExpect(jsonPath("$.historial.length()").value(2))
                .andExpect(jsonPath("$.historial[0].despues").value("En proceso"));

        mockMvc.perform(get("/api/incidencias/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.responsable").value("Tecnico de turno"));

        mockMvc.perform(patch("/api/incidencias/{id}/estado", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Solucionado","responsable":"Tecnico de turno","nota":" "}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(patch("/api/incidencias/{id}/estado", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Solucionado","responsable":"Tecnico de turno","nota":"Disco sustituido y grabación validada"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("Solucionado"))
                .andExpect(jsonPath("$.historial.length()").value(3));

        mockMvc.perform(patch("/api/incidencias/{id}/estado", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"En proceso","responsable":"Tecnico de turno","nota":"La falla volvió a presentarse durante la comprobación"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estado").value("En proceso"))
                .andExpect(jsonPath("$.historial.length()").value(4))
                .andExpect(jsonPath("$.historial[0].accion").value("REABIERTA"));
    }

    @Test
    void leavesSlaUnsetWhenNoApprovedObjectiveWasProvided() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "activoTipo": "CAMARA",
                                  "activoId": "CAM-SLA-TEST",
                                  "tipo": "Prueba de SLA opcional",
                                  "descripcion": "Incidencia sin objetivo de atención aprobado",
                                  "prioridad": "Media",
                                  "responsable": "Tecnico de turno"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.slaHoras").value(org.hamcrest.Matchers.nullValue()))
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(patch("/api/incidencias/{id}/sla", id.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"slaHoras\":48}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slaHoras").value(48))
                .andExpect(jsonPath("$.historial[0].accion").value("SLA_ACTUALIZADO"));

        mockMvc.perform(patch("/api/incidencias/{id}/sla", id.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"slaHoras\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slaHoras").value(org.hamcrest.Matchers.nullValue()));
    }

    @Test
    void createsRecordingIncidentLinkedToAUnit() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "activoTipo": "UNIDAD",
                                  "activoId": "UNIT-RECORDING-01",
                                  "tipo": "Cámara interior sin grabación",
                                  "descripcion": "Cámara o zona: interior. No se encontró video durante la revisión.",
                                  "prioridad": "Media",
                                  "responsable": "Tecnico de turno",
                                  "fechaReporte": "2026-12-06"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.activoTipo").value("UNIDAD"))
                .andExpect(jsonPath("$.activoId").value("UNIT-RECORDING-01"))
                .andExpect(jsonPath("$.tipo").value("Cámara interior sin grabación"))
                .andExpect(jsonPath("$.estado").value("Abierto"))
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(get("/api/incidencias/por-activo")
                        .param("tipo", "UNIDAD")
                        .param("id", "UNIT-RECORDING-01"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(id.longValue()));
    }

    @Test
    void tracksSuggestedAndConfirmedRootCauseSeparately() throws Exception {
        MvcResult created = mockMvc.perform(post("/api/incidencias")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "activoTipo": "CAMARA",
                                  "activoId": "CAM-CAUSE-TEST",
                                  "tipo": "Perdida de video",
                                  "descripcion": "La cámara perdió la señal",
                                  "prioridad": "Alta",
                                  "responsable": "Tecnico de turno"
                                }
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estadoCausa").value("NO_EVALUADA"))
                .andReturn();
        Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");

        mockMvc.perform(patch("/api/incidencias/{id}/analisis", id.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sintomaObservado": "La cámara pierde señal al mover el conector",
                                  "causaAnalisis": "Posible conector flojo",
                                  "estadoCausa": "SUGERIDA",
                                  "accionCorrectiva": "Inspeccionar y asegurar el conector"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sintomaObservado").value("La cámara pierde señal al mover el conector"))
                .andExpect(jsonPath("$.causaAnalisis").value("Posible conector flojo"))
                .andExpect(jsonPath("$.estadoCausa").value("SUGERIDA"))
                .andExpect(jsonPath("$.accionCorrectiva").value("Inspeccionar y asegurar el conector"))
                .andExpect(jsonPath("$.historial[0].accion").value("ANALISIS_CAUSA_ACTUALIZADO"))
                .andExpect(jsonPath("$.historial[0].despues", org.hamcrest.Matchers.containsString("Posible conector flojo")));

        mockMvc.perform(patch("/api/incidencias/{id}/analisis", id.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sintomaObservado": "La cámara pierde señal al mover el conector",
                                  "causaAnalisis": "Conector flojo confirmado durante la inspección",
                                  "estadoCausa": "CONFIRMADA",
                                  "accionCorrectiva": "Asegurar el conector y validar señal"
                                }
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.estadoCausa").value("CONFIRMADA"));

        mockMvc.perform(patch("/api/incidencias/{id}/analisis", id.longValue())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "sintomaObservado": "La cámara pierde señal al mover el conector",
                                  "causaAnalisis": "",
                                  "estadoCausa": "CONFIRMADA",
                                  "accionCorrectiva": ""
                                }
                                """))
                .andExpect(status().isBadRequest());
    }
}