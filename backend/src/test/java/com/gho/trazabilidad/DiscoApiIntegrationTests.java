package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DiscoApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void createsDiskAndReadsPersistedValues() throws Exception {
        String clave = "API-TEST-" + System.nanoTime();
        String payload = """
                {
                  "clave": "%s",
                  "marca": "Seagate",
                  "modelo": "SkyHawk",
                  "capacidadGb": 4000,
                  "numeroSerie": "SN-%s",
                  "unidad": "1120",
                  "terminal": "Atlacomulco",
                  "edificio": "Principal",
                  "cuarto": "CCTV",
                  "rack": "RACK-02",
                  "dvr": "DVR-08",
                  "bahia": "Slot 3",
                  "fechaCompra": "2025-01-10",
                  "fechaInstalacion": "2025-01-15",
                  "fechaGarantia": "2028-01-10",
                  "vidaUtilAnios": 4,
                  "estado": "Operativo",
                  "temperaturaC": 35,
                  "horasUso": 18452,
                  "smart": "Bueno",
                  "sectoresDanados": 0,
                  "proximaRevision": "2026-11-05",
                  "periodoRevisionDias": 14,
                  "responsableRevision": "Carlos Cruz",
                  "resultadoRevision": "Sin fallas",
                  "proveedor": "Almacen central",
                  "factura": "FAC-TEST-001",
                  "costoCompra": 3500,
                  "observaciones": "Registro de integracion"
                }
                """.formatted(clave, clave);

        MvcResult created = mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.clave").value(clave))
                .andExpect(jsonPath("$.terminal").value("Atlacomulco"))
                .andExpect(jsonPath("$.rack").value("RACK-02"))
                .andExpect(jsonPath("$.smart").value("Bueno"))
                .andExpect(jsonPath("$.periodoRevisionDias").value(14))
                .andExpect(jsonPath("$.costoCompra").value(3500))
                .andReturn();

        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        String id = location.substring(location.lastIndexOf('/') + 1);

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(Long.parseLong(id)))
                .andExpect(jsonPath("$.clave").value(clave))
                .andExpect(jsonPath("$.fechaCompra").value("2025-01-10"))
                .andExpect(jsonPath("$.fechaInstalacion").value("2025-01-15"))
                .andExpect(jsonPath("$.temperaturaC").value(35))
                .andExpect(jsonPath("$.periodoRevisionDias").value(14))
                .andExpect(jsonPath("$.unidad").value("1120"));

        mockMvc.perform(patch("/api/discos/{id}/programacion", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"proximaRevision":"2099-11-05","responsable":"Equipo de soporte","motivo":"Reprogramación por mantenimiento de la terminal"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.proximaRevision").value("2099-11-05"))
                .andExpect(jsonPath("$.responsableRevision").value("Equipo de soporte"));

        mockMvc.perform(get("/api/discos/{id}/eventos", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].accion").value("REVISION_REPROGRAMADA"))
                .andExpect(jsonPath("$[0].valorNuevo").value("2099-11-05"));

        mockMvc.perform(get("/api/discos"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].clave").value(clave));

        mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload.replace("\"clave\": \"" + clave + "\"", "\"clave\": \"" + clave + "-DUPLICATE-KEY\"")))
                .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/discos/{id}", id))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isNotFound());
    }

    @Test
    void persistsLifecycleTransitionsAndRejectsInvalidTransition() throws Exception {
        String clave = "LIFECYCLE-" + System.nanoTime();
        MvcResult created = mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","estado":"Operativo"}
                                """.formatted(clave)))
                .andExpect(status().isCreated())
                .andReturn();
        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        String id = location.substring(location.lastIndexOf('/') + 1);

        mockMvc.perform(patch("/api/discos/{id}/ciclo-vida", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"etapa":"Asignado","motivo":"Instalación registrada en terminal"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.etapaCicloVida").value("Asignado"))
                .andExpect(jsonPath("$.fechaInicioEtapa").isNotEmpty());

        mockMvc.perform(patch("/api/discos/{id}/ciclo-vida", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"etapa":"Pendiente de revisión","motivo":"Se programa atención del disco"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.etapaCicloVida").value("Pendiente de revisión"));

        mockMvc.perform(patch("/api/discos/{id}/ciclo-vida", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"etapa":"Disponible","motivo":"Cambio de etapa no permitido"}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.etapaCicloVida").value("Pendiente de revisión"));

        mockMvc.perform(delete("/api/discos/{id}", id))
                .andExpect(status().isNoContent());
    }
}
