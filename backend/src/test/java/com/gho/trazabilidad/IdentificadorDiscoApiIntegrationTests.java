package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import static org.hamcrest.Matchers.is;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class IdentificadorDiscoApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private DiscoRepository discoRepository;

    @Test
    void resolvesPhysicalLabelAfterAdminLinksItAndNormalizesSeparators() throws Exception {
        Disco disk = createDisk("HDO-ID-" + System.nanoTime());

        mockMvc.perform(post("/api/discos/{id}/identificadores", disk.getId())
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"ETIQUETA","valor":"U. 60109 D1"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.valorNormalizado", is("U60109D1")));

        mockMvc.perform(get("/api/discos/identificadores/resolver")
                        .param("valor", "u 60109-d1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(true)))
                .andExpect(jsonPath("$.disco.id", is(disk.getId().intValue())))
                .andExpect(jsonPath("$.identificador.tipo", is("ETIQUETA")));
    }

    @Test
    void blocksTechnicianFromLinkingIdentifiersAndRejectsGlobalDuplicates() throws Exception {
        Disco first = createDisk("HDO-ID-" + System.nanoTime());
        Disco second = createDisk("HDO-ID-" + System.nanoTime());

        mockMvc.perform(post("/api/discos/{id}/identificadores", first.getId())
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"ETIQUETA","valor":"U. 60519 D1"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/discos/{id}/identificadores", first.getId())
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"ETIQUETA","valor":"U. 60519 D1"}
                                """))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/discos/{id}/identificadores", second.getId())
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"OTRO","valor":"u60519-d1"}
                                """))
                .andExpect(status().isConflict());
    }

    @Test
    void reportsUnknownIdentifiersWithoutPretendingTheyWereResolved() throws Exception {
        mockMvc.perform(get("/api/discos/identificadores/resolver")
                        .param("valor", "U. 00000 D0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(false)))
                .andExpect(jsonPath("$.disco").doesNotExist());
    }

    @Test
    void createsDiskAndPhysicalIdentifierAtomicallyForAuthorizedRoles() throws Exception {
        String key = "HDO-NEW-" + System.nanoTime();
        String label = "U. 70812 D1";
        String body = """
                {
                  "disco": {"clave":"%s","numeroSerie":"SERIAL-%s","estado":"Operativo"},
                  "identificador": {"tipo":"ETIQUETA","valor":"%s"}
                }
                """.formatted(key, System.nanoTime(), label);

        mockMvc.perform(post("/api/discos/registrar-con-identificador")
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/discos/registrar-con-identificador")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clave", is(key)));

        mockMvc.perform(get("/api/discos/identificadores/resolver").param("valor", label))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(true)))
                .andExpect(jsonPath("$.disco.clave", is(key)));
        mockMvc.perform(get("/api/discos/identificadores/resolver").param("valor", key))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(true)));
    }

    @Test
    void quickRegistrationGeneratesInternalKeyAndReturnsExistingDiskWithoutDuplicating() throws Exception {
        String label = "U. 60525 D2";
        String body = """
                {
                  "identificador":"%s",
                  "marca":"Seagate",
                  "modelo":"SkyHawk",
                  "numeroSerie":"QUICK-%s",
                  "terminal":"Atlacomulco"
                }
                """.formatted(label, System.nanoTime());

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resultado", is("CREADO")))
                .andExpect(jsonPath("$.disco.clave").value(org.hamcrest.Matchers.matchesPattern("HDO-[0-9]{6}")))
                .andExpect(jsonPath("$.fechaRegistro").exists());

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultado", is("EXISTENTE")));

        mockMvc.perform(get("/api/discos/identificadores/resolver").param("valor", label))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(true)))
                .andExpect(jsonPath("$.disco.marca", is("Seagate")))
                .andExpect(jsonPath("$.disco.modelo", is("SkyHawk")));
    }

    @Test
    void quickRegistrationStoresCapturedSerialAndKeepsGeneratedInternalKey() throws Exception {
        String serial = "SCAN-SERIAL-" + System.nanoTime();
        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "identificador":"%s",
                                  "tipoIdentificador":"SERIE_FISICA",
                                  "marca":"Seagate",
                                  "modelo":"SkyHawk",
                                  "terminal":"Atlacomulco"
                                }
                                """.formatted(serial)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resultado", is("CREADO")))
                .andExpect(jsonPath("$.disco.clave", org.hamcrest.Matchers.matchesPattern("HDO-[0-9]{6}")))
                .andExpect(jsonPath("$.disco.numeroSerie", is(serial)));

        mockMvc.perform(get("/api/discos/identificadores/resolver").param("valor", serial))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.encontrado", is(true)))
                .andExpect(jsonPath("$.identificador.tipo", is("SERIE_FISICA")));
    }

    @Test
    void quickRegistrationQueuesConflictingDetailsForValidationInsteadOfCreatingAnotherDisk() throws Exception {
        Disco disk = createDisk("HDO-CONFLICT-" + System.nanoTime());
        disk.setMarca("Seagate");
        disk.setModelo("SkyHawk");
        disk.setTerminalNombre("Atlacomulco");
        discoRepository.saveAndFlush(disk);
        String label = "U. 70001 D1";
        mockMvc.perform(post("/api/discos/{id}/identificadores", disk.getId())
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"tipo":"ETIQUETA","valor":"%s"}
                                """.formatted(label)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "identificador":"%s",
                                  "marca":"Western Digital",
                                  "modelo":"Purple",
                                  "terminal":"Atlacomulco",
                                  "reportarDiscrepancia":true
                                }
                                """.formatted(label)))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.resultado", is("PENDIENTE_VALIDACION")))
                .andExpect(jsonPath("$.validacionId").isNumber());

        mockMvc.perform(get("/api/discos/identificadores/validaciones")
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].identificador", is(label)))
                .andExpect(jsonPath("$[0].claveExistente", is(disk.getClave())))
                .andExpect(jsonPath("$[0].estado", is("PENDIENTE")));
    }

    @Test
    void quickRegistrationReturnsExistingDiskWhenSerialAlreadyRegistered() throws Exception {
        Disco disk = createDisk("HDO-SERIAL-" + System.nanoTime());
        String serial = "SERIAL-" + System.nanoTime();
        disk.setNumeroSerie(serial);
        disk.setMarca("Seagate");
        disk.setModelo("SkyHawk");
        disk.setTerminalNombre("Atlacomulco");
        discoRepository.saveAndFlush(disk);

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "identificador":"U. 70002 D1",
                                  "marca":"Seagate",
                                  "modelo":"SkyHawk",
                                  "numeroSerie":"%s",
                                  "terminal":"Atlacomulco"
                                }
                                """.formatted(serial)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.resultado", is("EXISTENTE")))
                .andExpect(jsonPath("$.disco.clave", is(disk.getClave())));
    }

    @Test
    void explicitSerialDiscrepancyIsQueuedForValidation() throws Exception {
        Disco disk = createDisk("HDO-SERIAL-CONFLICT-" + System.nanoTime());
        String serial = "SERIAL-CONFLICT-" + System.nanoTime();
        disk.setNumeroSerie(serial);
        disk.setMarca("Seagate");
        disk.setModelo("SkyHawk");
        disk.setTerminalNombre("Atlacomulco");
        discoRepository.saveAndFlush(disk);

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "identificador":"ALT-%s",
                                  "tipoIdentificador":"ETIQUETA",
                                  "marca":"Western Digital",
                                  "modelo":"Purple",
                                  "numeroSerie":"%s",
                                  "terminal":"Atlacomulco",
                                  "reportarDiscrepancia":true
                                }
                                """.formatted(serial, serial)))
                .andExpect(status().isAccepted())
                .andExpect(jsonPath("$.resultado", is("PENDIENTE_VALIDACION")))
                .andExpect(jsonPath("$.disco.clave", is(disk.getClave())));
    }

    private Disco createDisk(String key) {
        Disco disk = new Disco();
        disk.setClave(key);
        disk.setEstado("Operativo");
        return discoRepository.saveAndFlush(disk);
    }
}
