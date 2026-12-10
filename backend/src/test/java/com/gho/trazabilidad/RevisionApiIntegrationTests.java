package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;

import static org.hamcrest.Matchers.notNullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RevisionApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private DiscoRepository discoRepository;

	@Autowired
	private RevisionRepository revisionRepository;

	@Autowired
	private IncidenciaRepository incidenciaRepository;

	@Autowired
	private OrdenTrabajoRepository ordenTrabajoRepository;

	@Test
	void savesMeasurementsAndCreatesFollowUpForFindings() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "discoId": %d,
				  "fecha": "%s",
				  "proximaRevision": "%s",
				  "responsable": "Tecnico de turno",
				  "resultado": "Con hallazgos",
				  "observaciones": "Se detectaron sectores dañados",
				  "mediciones": { "temperaturaC": 46, "sectoresDanados": 2, "horasUso": 22000, "smart": "Advertencia" }
				}
				""".formatted(disk.getId(), reviewDate, reviewDate.plusDays(30));

		mockMvc.perform(post("/api/revisiones")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.resultado").value("Con hallazgos"))
				.andExpect(jsonPath("$.medicionesAntes").value("Temp=35; sectores=0; horas=1000; SMART=Bueno"))
				.andExpect(jsonPath("$.incidenciaId").value(notNullValue()))
				.andExpect(jsonPath("$.ordenTrabajoId").value(notNullValue()));

		Disco updated = discoRepository.findById(disk.getId()).orElseThrow();
		org.junit.jupiter.api.Assertions.assertEquals(46, updated.getTemperaturaC());
		org.junit.jupiter.api.Assertions.assertEquals(2, updated.getSectoresDanados());
		org.junit.jupiter.api.Assertions.assertEquals(reviewDate.plusDays(30), updated.getFechaProximaRevision());
		org.junit.jupiter.api.Assertions.assertNull(updated.getPeriodoRevisionDias());
		org.junit.jupiter.api.Assertions.assertEquals(1, revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).size());
		org.junit.jupiter.api.Assertions.assertEquals(1, incidenciaRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).size());
		org.junit.jupiter.api.Assertions.assertNull(incidenciaRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).get(0).getSlaHoras());
		org.junit.jupiter.api.Assertions.assertEquals(1, ordenTrabajoRepository.findAllByOrderByVencimientoAsc().stream()
				.filter(order -> disk.getClave().equals(order.getActivo())).count());
		var linkedOrder = ordenTrabajoRepository.findAllByOrderByVencimientoAsc().stream()
				.filter(order -> disk.getClave().equals(order.getActivo()))
				.findFirst().orElseThrow();
		org.junit.jupiter.api.Assertions.assertEquals(incidenciaRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).get(0).getId(),
				linkedOrder.getIncidenciaId());
		org.junit.jupiter.api.Assertions.assertNull(linkedOrder.getVencimiento());

		mockMvc.perform(get("/api/revisiones").param("discoId", String.valueOf(disk.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].discoClave").value(disk.getClave()));
	}

	@Test
	void rejectsNextReviewBeforeCaptureDate() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "discoId": %d,
				  "fecha": "%s",
				  "proximaRevision": "%s",
				  "responsable": "Tecnico de turno",
				  "resultado": "Conforme",
				  "observaciones": "Sin hallazgos",
				  "mediciones": { "temperaturaC": 35, "sectoresDanados": 0, "horasUso": 1100, "smart": "Bueno" }
				}
				""".formatted(disk.getId(), reviewDate, reviewDate);

		mockMvc.perform(post("/api/revisiones")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isBadRequest());

		org.junit.jupiter.api.Assertions.assertEquals(0, revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).size());
	}

	private Disco createDisk() {
		Disco disk = new Disco();
		disk.setClave("REV-TEST-" + System.nanoTime());
		disk.setEstado("Operativo");
		disk.setActivo(true);
		disk.setTerminalNombre("Atlacomulco");
		disk.setTemperaturaC(35);
		disk.setSectoresDanados(0);
		disk.setHorasUso(1000L);
		disk.setEstadoSmart("Bueno");
		return discoRepository.saveAndFlush(disk);
	}
}