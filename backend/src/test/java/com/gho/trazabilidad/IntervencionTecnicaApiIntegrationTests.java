package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.IntervencionTecnica;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalDefaultService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class IntervencionTecnicaApiIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private UnidadRepository unidadRepository;
    @Autowired private DiscoRepository diskRepository;
    @Autowired private IntervencionTecnicaRepository interventionRepository;
        @Autowired private TerminalDefaultService terminalDefaultService;

    @Test
    void technicianSeesOwnInterventionsAndCannotChangeAnotherTechniciansWork() throws Exception {
        Unidad unit = createUnit();
        IntervencionTecnica intervention = createIntervention(unit, "tech-owner");

        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "tech-other"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(patch("/api/intervenciones/{id}/estado", intervention.getId())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "tech-other")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","resultado":"Listo","fechaFin":"2026-11-27T12:00:00"}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-User", "supervisor")
                        .header("X-Test-Role", "Supervisor")
                        .param("actividad", "Diagnóstico")
                        .param("estado", "En proceso")
                        .param("desde", LocalDateTime.now().minusDays(1).toLocalDate().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].tecnico").value("tech-owner"))
                        .andExpect(jsonPath("$[0].terminalNombre").value("Atlacomulco"));
    }

    @Test
    void auditorCanReadAllButCannotUpdateAndFiltersRespectDateRange() throws Exception {
        Unidad unit = createUnit();
        IntervencionTecnica intervention = createIntervention(unit, "tech-history");

        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-Role", "Consulta")
                        .param("tecnico", "tech-history")
                        .param("desde", LocalDateTime.now().plusDays(1).toLocalDate().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));

        mockMvc.perform(patch("/api/intervenciones/{id}/estado", intervention.getId())
                        .header("X-Test-Role", "Consulta")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","resultado":"Listo","fechaFin":"2026-11-27T12:00:00"}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void onlyTheOwnerCanReadInterventionEvidenceUnlessSupervisorOrAuditor() throws Exception {
        IntervencionTecnica intervention = createIntervention(createUnit(), "tech-evidence-owner");
        String path = "/api/evidencias";

        mockMvc.perform(get(path).param("tipo", "INTERVENCION").param("id", intervention.getId().toString())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "tech-evidence-other"))
                .andExpect(status().isNotFound());

        mockMvc.perform(get(path).param("tipo", "INTERVENCION").param("id", intervention.getId().toString())
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", "tech-evidence-owner"))
                .andExpect(status().isOk());

        mockMvc.perform(get(path).param("tipo", "INTERVENCION").param("id", intervention.getId().toString())
                        .header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk());

        mockMvc.perform(get(path).param("tipo", "INTERVENCION").param("id", intervention.getId().toString())
                        .header("X-Test-Role", "Consulta"))
                .andExpect(status().isOk());
    }

    @Test
    void rejectsInvertedDateRange() throws Exception {
        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-Role", "Supervisor")
                        .param("desde", "2026-11-28")
                        .param("hasta", "2026-11-27"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void supervisorCanFilterTeamInterventionsByDisk() throws Exception {
        Unidad unit = createUnit();
        Disco disk = createDisk();
        IntervencionTecnica intervention = createIntervention(unit, "tech-disk-filter");
        intervention.setDiscoInstalado(disk);
        interventionRepository.saveAndFlush(intervention);
        createIntervention(unit, "tech-other-disk");

        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-Role", "Supervisor")
                        .param("discoId", disk.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].id").value(intervention.getId()))
                .andExpect(jsonPath("$[0].discoInstaladoId").value(disk.getId()));

        mockMvc.perform(get("/api/intervenciones")
                        .header("X-Test-Role", "Supervisor")
                        .param("page", "1")
                        .param("size", "1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void supervisorCanOnlySuperviseAndCannotCreateOrUpdateTechnicalRecords() throws Exception {
        Unidad unit = createUnit();
        IntervencionTecnica intervention = createIntervention(unit, "tech-supervised");
        String request = """
                {
                  "unidadId": %d,
                  "actividad": "Diagnóstico",
                  "motivo": "Prueba de permisos",
                  "estado": "Pendiente",
                  "resultado": "Pendiente",
                  "fechaInicio": "2026-11-27T12:00:00"
                }
                """.formatted(unit.getId());

        mockMvc.perform(post("/api/intervenciones")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/intervenciones/{id}/estado", intervention.getId())
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"estado":"Finalizada","resultado":"Listo","fechaFin":"2026-11-27T12:00:00"}
                                """))
                .andExpect(status().isForbidden());
    }

    private Unidad createUnit() {
        Unidad unit = new Unidad();
        unit.setClave("BUS-INTERVENTION-" + System.nanoTime());
        unit.setNombre("Autobús de pruebas");
        unit.setEstado("Activa");
        unit.setActivo(true);
        unit.setFechaCreacion(LocalDateTime.now());
        unit.setTerminal(terminalDefaultService.requireDefaultTerminal());
        return unidadRepository.saveAndFlush(unit);
    }

    private IntervencionTecnica createIntervention(Unidad unit, String technician) {
        IntervencionTecnica intervention = new IntervencionTecnica();
        intervention.setUnidad(unit);
        intervention.setTecnico(technician);
        intervention.setActividad("Diagnóstico");
        intervention.setMotivo("Prueba de permisos");
        intervention.setResultado("Pendiente de revisión");
        intervention.setEstado("En proceso");
        intervention.setFechaInicio(LocalDateTime.now());
        return interventionRepository.saveAndFlush(intervention);
    }

    private Disco createDisk() {
        Disco disk = new Disco();
        disk.setClave("DISK-INTERVENTION-" + System.nanoTime());
        disk.setEstado("Operativo");
        disk.setFechaCreacion(LocalDateTime.now());
        disk.setTerminalActual(terminalDefaultService.requireDefaultTerminal());
        disk.setTerminalNombre("Atlacomulco");
        return diskRepository.saveAndFlush(disk);
    }
}
