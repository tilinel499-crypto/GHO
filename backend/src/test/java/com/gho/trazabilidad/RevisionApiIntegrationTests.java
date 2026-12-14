package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.PoliticaPreventiva;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.PoliticaPreventivaRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDate;

import static org.junit.jupiter.api.Assertions.assertEquals;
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

	@Autowired
	private PoliticaPreventivaRepository politicaRepository;

	@Autowired
	private EventoOperativoRepository eventoRepository;

	@BeforeEach
	void resetPreventivePolicy() {
		politicaRepository.deleteAll();
	}

	@Test
	void savesMeasurementsAndCreatesFollowUpForFindings() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "solicitudId": "c784d467-c15a-4015-8e53-d3b22a62915f",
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
					.header("X-Test-User", "authenticated.tech")
					.header("User-Agent", "HDO-Test/1.0")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.resultado").value("Con hallazgos"))
				.andExpect(jsonPath("$.responsable").value("authenticated.tech"))
				.andExpect(jsonPath("$.terminalCaptura").value("Atlacomulco"))
				.andExpect(jsonPath("$.fechaRegistro").value(notNullValue()))
				.andExpect(jsonPath("$.medicionesAntes").value("Temp=35; sectores=0; horas=1000; SMART=Bueno"))
				.andExpect(jsonPath("$.incidenciaId").value(notNullValue()))
				.andExpect(jsonPath("$.ordenTrabajoId").value(notNullValue()));

		Disco updated = discoRepository.findById(disk.getId()).orElseThrow();
		org.junit.jupiter.api.Assertions.assertEquals(46, updated.getTemperaturaC());
		org.junit.jupiter.api.Assertions.assertEquals(2, updated.getSectoresDanados());
		org.junit.jupiter.api.Assertions.assertEquals(reviewDate.plusDays(30), updated.getFechaProximaRevision());
		org.junit.jupiter.api.Assertions.assertNull(updated.getPeriodoRevisionDias());
		org.junit.jupiter.api.Assertions.assertEquals(1, revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).size());
		var savedRevision = revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).get(0);
		var auditEvent = eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("REVISION",
				String.valueOf(savedRevision.getId())).get(0);
		assertEquals("HDO-Test/1.0", auditEvent.getAgenteUsuario());
		org.junit.jupiter.api.Assertions.assertNotNull(auditEvent.getIpOrigen());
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
				.andExpect(jsonPath("$[0].discoClave").value(disk.getClave()))
				.andExpect(jsonPath("$[0].incidenciaId").value(notNullValue()))
				.andExpect(jsonPath("$[0].ordenTrabajoId").value(notNullValue()));
	}

	@Test
	void rejectsNextReviewBeforeCaptureDate() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "solicitudId": "9d6607ca-34df-4e29-aa36-99532fa21fd1",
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

	@Test
	void duplicateSubmissionReturnsTheExistingRevisionAndDoesNotRepeatFollowUp() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "solicitudId": "96da3661-aac9-4455-a124-482768203c16",
				  "discoId": %d,
				  "fecha": "%s",
				  "proximaRevision": "%s",
				  "responsable": "Untrusted client name",
				  "resultado": "Con hallazgos",
				  "observaciones": "Revisión duplicada de prueba",
				  "mediciones": { "temperaturaC": 40, "sectoresDanados": 1, "horasUso": 2000, "smart": "Bueno" }
				}
				""".formatted(disk.getId(), reviewDate, reviewDate.plusDays(30));

		MvcResult first = mockMvc.perform(post("/api/revisiones")
					.header("X-Test-User", "authenticated.tech")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isCreated())
				.andReturn();
		MvcResult retry = mockMvc.perform(post("/api/revisiones")
					.header("X-Test-User", "authenticated.tech")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isCreated())
				.andReturn();

		assertEquals(((Number) JsonPath.read(first.getResponse().getContentAsString(), "$.id")).longValue(),
				((Number) JsonPath.read(retry.getResponse().getContentAsString(), "$.id")).longValue());
		assertEquals(((Number) JsonPath.read(first.getResponse().getContentAsString(), "$.incidenciaId")).longValue(),
				((Number) JsonPath.read(retry.getResponse().getContentAsString(), "$.incidenciaId")).longValue());
		assertEquals(((Number) JsonPath.read(first.getResponse().getContentAsString(), "$.ordenTrabajoId")).longValue(),
				((Number) JsonPath.read(retry.getResponse().getContentAsString(), "$.ordenTrabajoId")).longValue());
		assertEquals(1, revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).size());
		assertEquals(1, incidenciaRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).size());
		assertEquals(1, ordenTrabajoRepository.findAllByOrderByVencimientoAsc().stream()
				.filter(order -> disk.getClave().equals(order.getActivo())).count());
	}

	@Test
	void usesConfiguredThresholdsToSetFollowUpPriority() throws Exception {
		Disco disk = createDisk();
		PoliticaPreventiva policy = new PoliticaPreventiva();
		policy.setTemperaturaMaximaC(40);
		policy.setSectoresDanadosDesde(5);
		policy.setHorasUsoDesde(50000L);
		policy.setActivo(true);
		politicaRepository.saveAndFlush(policy);

		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "solicitudId": "f99e1743-d890-450f-8ae4-2e5e9db6246c",
				  "discoId": %d,
				  "fecha": "%s",
				  "proximaRevision": "%s",
				  "resultado": "Con hallazgos",
				  "observaciones": "La temperatura excede el umbral configurado",
				  "mediciones": { "temperaturaC": 41, "sectoresDanados": 0, "horasUso": 2000, "smart": "Bueno" }
				}
				""".formatted(disk.getId(), reviewDate, reviewDate.plusDays(30));

		mockMvc.perform(post("/api/revisiones")
					.header("X-Test-User", "authenticated.tech")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isCreated());

		var incident = incidenciaRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).get(0);
		assertEquals("Critica", incident.getSeveridad());
		assertEquals(1, ordenTrabajoRepository.findAllByOrderByVencimientoAsc().stream()
				.filter(order -> incident.getId().equals(order.getIncidenciaId())).count());
	}

	@Test
	void requiresFindingsAndJustificationForSmartWarning() throws Exception {
		Disco disk = createDisk();
		LocalDate reviewDate = LocalDate.now();
		String payload = """
				{
				  "solicitudId": "c7bbcc69-8902-4c8f-8af1-f24fdb654aff",
				  "discoId": %d,
				  "fecha": "%s",
				  "proximaRevision": "%s",
				  "resultado": "Conforme",
				  "observaciones": "Sin observaciones",
				  "mediciones": { "temperaturaC": 35, "sectoresDanados": 0, "horasUso": 1000, "smart": "Advertencia" }
				}
				""".formatted(disk.getId(), reviewDate, reviewDate.plusDays(30));

		mockMvc.perform(post("/api/revisiones")
					.header("X-Test-User", "authenticated.tech")
					.contentType(MediaType.APPLICATION_JSON)
					.content(payload))
				.andExpect(status().isBadRequest());
		assertEquals(0, revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(disk.getId()).size());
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