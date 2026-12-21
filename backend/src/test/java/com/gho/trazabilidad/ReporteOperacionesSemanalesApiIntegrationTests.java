package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReporteOperacionesSemanalesApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UnidadRepository unitRepository;

    @Test
    void downloadsCsvForSevenDayRange() throws Exception {
        mockMvc.perform(get("/api/reportes/operaciones-semanales/contenido")
                        .header("X-Test-Role", "Administrador")
                        .param("desde", "2026-12-01")
                        .param("hasta", "2026-12-07"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("text/csv;charset=UTF-8"))
                .andExpect(header().string("Content-Disposition", containsString("operaciones-")))
                .andExpect(content().string(containsString("fecha,tipo,autobus")));
    }

    @Test
    void rejectsIncompleteOrLongDateRanges() throws Exception {
        mockMvc.perform(get("/api/reportes/operaciones-semanales/contenido")
                        .header("X-Test-Role", "Administrador")
                        .param("desde", "2026-12-01"))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/reportes/operaciones-semanales/contenido")
                        .header("X-Test-Role", "Administrador")
                        .param("desde", "2026-12-01")
                        .param("hasta", "2026-12-08"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void includesUnitIncidentsInWeeklyOperationsCsv() throws Exception {
        Unidad unit = new Unidad();
        unit.setClave("BUS-INCIDENT-REPORT-" + System.nanoTime());
        unit.setNombre("Autobús para reporte de prueba");
        unit.setEstado("Activa");
        unit.setActivo(true);
        unit.setFechaCreacion(LocalDateTime.now());
        unit = unitRepository.saveAndFlush(unit);

        LocalDate from = LocalDate.now(ZoneId.of("America/Mexico_City"))
                .with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate incidentDate = from.plusDays(2);
        mockMvc.perform(post("/api/incidencias")
                        .contentType("application/json")
                        .content("""
                                {
                                  "activoTipo": "UNIDAD",
                                  "activoId": "%d",
                                  "tipo": "Cámara interior sin grabación",
                                  "descripcion": "No se encontró video en la revisión",
                                  "prioridad": "Media",
                                  "responsable": "tecnico-prueba",
                                  "fechaReporte": "%s"
                                }
                                """.formatted(unit.getId(), incidentDate)))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/reportes/operaciones-semanales/contenido")
                        .header("X-Test-Role", "Administrador")
                        .param("desde", from.toString())
                        .param("hasta", from.plusDays(6).toString()))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("INCIDENCIA")))
                .andExpect(content().string(containsString(unit.getClave())))
                .andExpect(content().string(containsString("Cámara interior sin grabación")))
                .andExpect(content().string(containsString("No se encontró video en la revisión")));
    }
}
