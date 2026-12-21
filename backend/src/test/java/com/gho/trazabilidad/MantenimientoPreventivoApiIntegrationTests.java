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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class MantenimientoPreventivoApiIntegrationTests {
    @Autowired private MockMvc mockMvc;
    @Autowired private DiscoRepository discoRepository;

    @Test
    void noInventsThresholdsAndOnlyAdministratorsCanActivateThem() throws Exception {
        mockMvc.perform(get("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Supervisor"))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(false))
                .andExpect(jsonPath("$.temperaturaMaximaC").value(org.hamcrest.Matchers.nullValue()));

        mockMvc.perform(put("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temperaturaMaximaC":60,"sectoresDanadosDesde":null,"horasUsoDesde":5000,"activo":true}
                                """))
                .andExpect(status().isBadRequest());

        mockMvc.perform(put("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temperaturaMaximaC":60,"sectoresDanadosDesde":10,"horasUsoDesde":5000,"activo":true}
                                """))
                .andExpect(status().isForbidden());

        mockMvc.perform(put("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temperaturaMaximaC":60,"sectoresDanadosDesde":10,"horasUsoDesde":5000,"activo":true}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activo").value(true))
                .andExpect(jsonPath("$.actualizadoPor").value("test"));
    }

    @Test
    void analysisUsesSavedDiskReadingsAndConfiguredThresholds() throws Exception {
        Disco disk = new Disco();
        disk.setClave("PREV-API-" + System.nanoTime());
        disk.setEstado("Operativo");
        disk.setActivo(true);
        disk.setTerminalNombre("Atlacomulco");
        disk.setTemperaturaC(60);
        disk.setSectoresDanados(0);
        disk.setHorasUso(1000L);
        disk.setEstadoSmart("Bueno");
        disk = discoRepository.saveAndFlush(disk);

        mockMvc.perform(put("/api/mantenimiento-preventivo/politica")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"temperaturaMaximaC":60,"sectoresDanadosDesde":10,"horasUsoDesde":5000,"activo":true}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/mantenimiento-preventivo/analisis")
                        .header("X-Test-Role", "Administrador"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].clave", org.hamcrest.Matchers.hasItem(disk.getClave())))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("Temperatura elevada")));
    }
}
