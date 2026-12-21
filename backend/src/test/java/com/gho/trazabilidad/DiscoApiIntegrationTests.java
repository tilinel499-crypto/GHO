package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalDefaultService;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.junit.jupiter.api.Assertions.assertThrows;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class DiscoApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private GrabadorRepository grabadorRepository;

        @Autowired
        private TerminalDefaultService terminalDefaultService;

    @Test
    void assignsDiskToRecorderBayAndRejectsOccupiedOrOutOfRangeBays() throws Exception {
        Grabador recorder = new Grabador();
        recorder.setTipo("NVR");
        recorder.setMarca("Pruebas");
        recorder.setModelo("NVR-2-BAY");
        recorder.setCapacidadMaxima(2);
        recorder.setActivo(true);
        recorder.setTerminal(terminalDefaultService.requireDefaultTerminal());
        recorder = grabadorRepository.saveAndFlush(recorder);
        long recorderId = recorder.getId();

        mockMvc.perform(get("/api/grabadores/opciones"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == %d)].capacidadMaxima".formatted(recorderId))
                        .value(org.hamcrest.Matchers.contains(2)));

        String firstKey = "BAY-DISK-A-" + System.nanoTime();
        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","capacidadGb":4000,"tipoDisco":"SSD","estado":"Nuevo","grabadorId":%d,"bahia":"1"}
                                """.formatted(firstKey, firstKey, recorderId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.tipoDisco").value("SSD"))
                .andExpect(jsonPath("$.capacidadGb").value(4000))
                .andExpect(jsonPath("$.numeroSerie").value("SN-" + firstKey))
                .andExpect(jsonPath("$.grabadorId").value(recorderId))
                .andExpect(jsonPath("$.bahia").value("1"));

        String secondKey = "BAY-DISK-B-" + System.nanoTime();
        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo","grabadorId":%d,"bahia":"1"}
                                """.formatted(secondKey, secondKey, recorderId)))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo","grabadorId":%d,"bahia":"3"}
                                """.formatted(secondKey, secondKey, recorderId)))
                .andExpect(status().isBadRequest());

        String secondBayKey = "BAY-DISK-D-" + System.nanoTime();
        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo","grabadorId":%d,"bahia":"2"}
                                """.formatted(secondBayKey, secondBayKey, recorderId)))
                .andExpect(status().isCreated());

        mockMvc.perform(put("/api/grabadores/{id}", recorderId)
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"NVR","marca":"Pruebas","modelo":"NVR-2-BAY","capacidadMaxima":1}
                                """))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"BAY-DISK-C-%s","estado":"Nuevo","tipoDisco":"NVME"}
                                """.formatted(System.nanoTime())))
                .andExpect(status().isBadRequest());
    }

    @Test
    void preventsStructuredAssignmentOverLegacyTextLocation() throws Exception {
        Grabador recorder = new Grabador();
        recorder.setTipo("NVR");
        recorder.setMarca("Legacy");
        recorder.setModelo("NVR-LEGACY");
        recorder.setCapacidadMaxima(1);
        recorder.setActivo(true);
        recorder.setTerminal(terminalDefaultService.requireDefaultTerminal());
        recorder = grabadorRepository.saveAndFlush(recorder);

        String legacyKey = "LEGACY-BAY-" + System.nanoTime();
        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo","dvr":"NVR Legacy NVR-LEGACY","bahia":"1"}
                                """.formatted(legacyKey, legacyKey)))
                .andExpect(status().isCreated());

        String structuredKey = "STRUCTURED-BAY-" + System.nanoTime();
        mockMvc.perform(post("/api/discos")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","numeroSerie":"SN-%s","estado":"Nuevo","grabadorId":%d,"bahia":"1"}
                                """.formatted(structuredKey, structuredKey, recorder.getId())))
                .andExpect(status().isConflict());
    }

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
                        .header("X-Test-User", "disk-registrar")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.clave").value(clave))
                .andExpect(jsonPath("$.terminal").value("Atlacomulco"))
                .andExpect(jsonPath("$.terminalPropietaria").value("Atlacomulco"))
                .andExpect(jsonPath("$.rack").value("RACK-02"))
                .andExpect(jsonPath("$.smart").value("Bueno"))
                .andExpect(jsonPath("$.periodoRevisionDias").value(14))
                .andExpect(jsonPath("$.costoCompra").value(3500))
                .andReturn();

        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        String id = location.substring(location.lastIndexOf('/') + 1);

        mockMvc.perform(get("/api/auditoria")
                        .param("entidadTipo", "DISCO")
                        .param("entidadId", id)
                        .param("accion", "DISCO_REGISTRADO")
                        .param("usuario", "disk-registrar"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].valorNuevo").value(containsString(clave)))
                .andExpect(jsonPath("$[0].nota").value("Registro inicial del disco"));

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
                .andExpect(content().string(containsString(clave)));

        mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload.replace("\"clave\": \"" + clave + "\"", "\"clave\": \"" + clave + "-DUPLICATE-KEY\"")))
                .andExpect(status().isConflict());

        mockMvc.perform(delete("/api/discos/{id}", id)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"motivo":"Registro creado para prueba de papelera"}
                                """))
                .andExpect(status().isNoContent());

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/discos/papelera").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(clave)));

        mockMvc.perform(post("/api/discos/{id}/restaurar-papelera", id)
                        .header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clave").value(clave));

        mockMvc.perform(get("/api/discos/{id}/versiones", id).header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].snapshotJson").isNotEmpty());

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.clave").value(clave));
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

        mockMvc.perform(delete("/api/discos/{id}", id)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"motivo":"Registro creado para prueba de papelera"}
                                """))
                .andExpect(status().isNoContent());
    }

    @Test
    void preventsRetiringADiskDirectlyWhileItIsAssignedToABus() throws Exception {
        String clave = "LIFECYCLE-ASSIGNED-" + System.nanoTime();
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
        jdbcTemplate.update("UPDATE discos SET unidad_clave = ? WHERE id = ?", "BUS-01", Long.valueOf(id));

        mockMvc.perform(patch("/api/discos/{id}/ciclo-vida", id)
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"etapa":"Retirado","motivo":"Retiro preventivo autorizado"}
                                """))
                .andExpect(status().isConflict());
        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidad").value("BUS-01"))
                .andExpect(jsonPath("$.estado").value("Operativo"));
    }

    @Test
    void requiresStorageLocationBeforeLifecycleRetirement() throws Exception {
        String clave = "LIFECYCLE-NO-LOCATION-" + System.nanoTime();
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
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"etapa":"Retirado","motivo":"Retiro preventivo autorizado"}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void restoresOnlyAdministrativeFieldsAndKeepsOperationalLocation() throws Exception {
        String clave = "VERSION-" + System.nanoTime();
        MvcResult created = mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","marca":"Seagate","modelo":"Original","capacidadGb":4000,"terminal":"Terminal original","estado":"Operativo"}
                                """.formatted(clave)))
                .andExpect(status().isCreated())
                .andReturn();
        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        String id = location.substring(location.lastIndexOf('/') + 1);

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/discos/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","marca":"Western Digital","modelo":"Nuevo","capacidadGb":8000,"terminal":"Terminal nueva","estado":"Operativo"}
                                """.formatted(clave)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.terminal").value("Terminal nueva"));

        MvcResult versions = mockMvc.perform(get("/api/discos/{id}/versiones", id).header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andReturn();
        java.util.List<Integer> versionIds = com.jayway.jsonpath.JsonPath.read(versions.getResponse().getContentAsString(), "$[*].id");
        int oldestVersionId = versionIds.get(versionIds.size() - 1);

        mockMvc.perform(put("/api/discos/{id}/restaurar", id)
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"versionId":%d,"motivo":"Restaurar datos de compra capturados previamente"}
                                """.formatted(oldestVersionId)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marca").value("Seagate"))
                .andExpect(jsonPath("$.modelo").value("Original"))
                .andExpect(jsonPath("$.terminal").value("Terminal nueva"))
                .andExpect(jsonPath("$.terminalPropietaria").value("Terminal original"))
                .andExpect(jsonPath("$.estado").value("Operativo"));
    }

    @Test
    void appliesComparedImportUpdatesAndCreatesAtomicallyWithoutRemovingAbsentDisks() throws Exception {
        String key = "COMPARE-" + System.nanoTime();
        MvcResult created = mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","marca":"Seagate","estado":"Operativo"}
                                """.formatted(key)))
                .andExpect(status().isCreated())
                .andReturn();
        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        String id = location.substring(location.lastIndexOf('/') + 1);
        String newKey = "COMPARE-NEW-" + System.nanoTime();

        mockMvc.perform(post("/api/discos/importar/comparar/aplicar")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nuevos":[{"clave":"%s","estado":"Operativo"}],
                                  "actualizaciones":[{"discoId":%s,"disco":{"clave":"%s","marca":"Western Digital","estado":"Operativo","terminal":"Terminal norte"}}],
                                  "motivo":"Conciliación validada contra el inventario físico"
                                }
                                """.formatted(newKey, id, key)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].terminalPropietaria").value("Atlacomulco"))
                .andExpect(jsonPath("$[1].terminalPropietaria").value("Atlacomulco"));

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marca").value("Western Digital"))
                .andExpect(jsonPath("$.terminal").value("Terminal norte"))
                .andExpect(jsonPath("$.terminalPropietaria").value("Atlacomulco"));
        mockMvc.perform(get("/api/discos"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .string(containsString(newKey)));

        mockMvc.perform(post("/api/discos/importar/comparar/aplicar")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nuevos":[{"clave":"%s","estado":"Operativo"}],"actualizaciones":[],"motivo":"Prueba de duplicado"}
                                """.formatted(key)))
                .andExpect(status().isConflict());
    }

    @Test
    void diskOwnerMatchesItsOperationalTerminal() throws Exception {
        String clave = "OWNER-" + System.nanoTime();
        MvcResult created = mockMvc.perform(post("/api/discos")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clave":"%s","estado":"Operativo","terminal":"Terminal actual"}
                                """.formatted(clave)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.terminalPropietaria").value("Terminal actual"))
                .andReturn();
        String location = created.getResponse().getHeader("Location");
        if (location == null) throw new AssertionError("POST response did not contain a Location header");
        long id = Long.parseLong(location.substring(location.lastIndexOf('/') + 1));

        mockMvc.perform(get("/api/discos/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.terminalPropietaria").value("Terminal actual"))
                .andExpect(jsonPath("$.terminal").value("Terminal actual"));
    }
}
