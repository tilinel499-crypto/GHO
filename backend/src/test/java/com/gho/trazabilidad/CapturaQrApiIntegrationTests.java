package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.RegistroCapturaQrRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class CapturaQrApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private DiscoRepository diskRepository;

	@Autowired
	private RegistroCapturaQrRepository captureRepository;

	@Autowired
	private IncidenciaRepository incidentRepository;

	@Autowired
	private EventoOperativoRepository eventRepository;

	@Test
	void capturesBusDispatchAndCreatesLinkedIncidentOnlyWhenRequested() throws Exception {
		Disco disk = createDisk("QR-CAPTURE-" + System.nanoTime());

		String response = mockMvc.perform(post("/api/capturas-qr")
						.header("X-Test-User", "capturista")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "discoId": %d,
								  "numeroUnidad": "AUT-1042",
								  "destino": "Toluca",
								  "nombreChofer": "Chofer de prueba",
								  "tieneIncidencia": true,
								  "tipoIncidencia": "Conector inestable",
								  "descripcionIncidencia": "La conexión requiere revisión al llegar a destino.",
								  "claveSincronizacion": "11111111-1111-4111-8111-111111111111"
								}
								""".formatted(disk.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.discoId").value(disk.getId()))
				.andExpect(jsonPath("$.discoClave").value(disk.getClave()))
				.andExpect(jsonPath("$.numeroUnidad").value("AUT-1042"))
				.andExpect(jsonPath("$.terminalOrigen").value("Atlacomulco"))
				.andExpect(jsonPath("$.destino").value("Toluca"))
				.andExpect(jsonPath("$.nombreChofer").value("Chofer de prueba"))
				.andExpect(jsonPath("$.tieneIncidencia").value(true))
				.andExpect(jsonPath("$.incidenciaId").isNumber())
				.andExpect(jsonPath("$.capturadoPor").value("capturista"))
				.andReturn().getResponse().getContentAsString();

		Long captureId = ((Number) com.jayway.jsonpath.JsonPath.read(response, "$.id")).longValue();
		Long incidentId = ((Number) com.jayway.jsonpath.JsonPath.read(response, "$.incidenciaId")).longValue();
		var savedIncident = incidentRepository.findById(incidentId).orElseThrow();
		assertEquals(disk.getId(), savedIncident.getDisco().getId());
		assertEquals("Media", savedIncident.getSeveridad());
		assertEquals("capturista", savedIncident.getResponsable());
		Disco persistedDisk = diskRepository.findById(disk.getId()).orElseThrow();
		assertEquals("UNIDAD-ORIGINAL", persistedDisk.getUnidadClave());
		assertEquals("Terminal existente", persistedDisk.getTerminalNombre());
		assertEquals(1, captureRepository.findByDisco_IdOrderByFechaRegistroDesc(disk.getId()).size());
		assertEquals(1, eventRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(disk.getId()))
				.stream().filter(event -> "CAPTURA_QR_REGISTRADA".equals(event.getAccion())).count());

		mockMvc.perform(get("/api/capturas-qr").param("discoId", String.valueOf(disk.getId())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(captureId))
				.andExpect(jsonPath("$[0].incidenciaId").value(incidentId));
	}

	@Test
	void capturesWithoutIncidentWithoutCreatingIncident() throws Exception {
		Disco disk = createDisk("QR-CAPTURE-NO-INCIDENT-" + System.nanoTime());
		long incidentsBefore = incidentRepository.count();

		mockMvc.perform(post("/api/capturas-qr")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "discoId": %d,
								  "numeroUnidad": "AUT-2050",
								  "destino": "Atlacomulco",
								  "nombreChofer": "Operador de prueba",
								  "tieneIncidencia": false,
								  "claveSincronizacion": "22222222-2222-4222-8222-222222222222"
								}
								""".formatted(disk.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.terminalOrigen").value("Atlacomulco"))
				.andExpect(jsonPath("$.tieneIncidencia").value(false))
				.andExpect(jsonPath("$.atendioRevision").value(false))
				.andExpect(jsonPath("$.incidenciaId").value(org.hamcrest.Matchers.nullValue()));

		assertEquals(incidentsBefore, incidentRepository.count());
	}

	@Test
	void attendedQrCaptureIsReturnedForReminderSuppression() throws Exception {
		Disco disk = createDisk("QR-ATTENDED-" + System.nanoTime());

		mockMvc.perform(post("/api/capturas-qr")
						.header("X-Test-User", "capturista")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "discoId": %d,
								  "numeroUnidad": "AUT-5001",
								  "destino": "Toluca",
								  "nombreChofer": "Chofer de prueba",
								  "tieneIncidencia": false,
								  "atendioRevision": true,
								  "claveSincronizacion": "33333333-3333-4333-8333-333333333333"
								}
								""".formatted(disk.getId())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.atendioRevision").value(true));

		String attentions = mockMvc.perform(get("/api/capturas-qr/atenciones"))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		var attendedDiskIds = com.jayway.jsonpath.JsonPath.<java.util.List<Number>>read(attentions, "$..discoId");
		assertTrue(attendedDiskIds.stream().anyMatch(id -> id.longValue() == disk.getId()));
		assertEquals("UNIDAD-ORIGINAL", diskRepository.findById(disk.getId()).orElseThrow().getUnidadClave());
	}

	@Test
	void rejectsIncidentWithoutTypeAndDescription() throws Exception {
		Disco disk = createDisk("QR-CAPTURE-INVALID-" + System.nanoTime());

		mockMvc.perform(post("/api/capturas-qr")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{
								  "discoId": %d,
								  "numeroUnidad": "AUT-3099",
								  "destino": "Toluca",
								  "nombreChofer": "Chofer de prueba",
								  "tieneIncidencia": true,
								  "claveSincronizacion": "44444444-4444-4444-8444-444444444444"
								}
								""".formatted(disk.getId())))
				.andExpect(status().isBadRequest());

		assertEquals(0, captureRepository.findByDisco_IdOrderByFechaRegistroDesc(disk.getId()).size());
	}

	@Test
	void repeatedQrSubmissionWithSameSyncKeyDoesNotDuplicateCaptureIncidentOrEvent() throws Exception {
		Disco disk = createDisk("QR-IDEMPOTENT-" + System.nanoTime());
		String payload = """
				{
				  "discoId": %d,
				  "numeroUnidad": "AUT-5555",
				  "destino": "Toluca",
				  "nombreChofer": "Chofer de prueba",
				  "tieneIncidencia": true,
				  "tipoIncidencia": "Conector inestable",
				  "descripcionIncidencia": "Se requiere revisar el conector.",
				  "claveSincronizacion": "55555555-5555-4555-8555-555555555555"
				}
				""".formatted(disk.getId());

		String first = mockMvc.perform(post("/api/capturas-qr")
						.header("X-Test-User", "captura-idempotente")
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		String retry = mockMvc.perform(post("/api/capturas-qr")
						.header("X-Test-User", "captura-idempotente")
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();

		Number firstId = com.jayway.jsonpath.JsonPath.read(first, "$.id");
		Number retryId = com.jayway.jsonpath.JsonPath.read(retry, "$.id");
		assertEquals(firstId.longValue(), retryId.longValue());
		assertEquals(1, captureRepository.findByDisco_IdOrderByFechaRegistroDesc(disk.getId()).size());
		assertEquals(1, incidentRepository.findByDiscoIdOrderByFechaReporteDesc(disk.getId()).size());
		assertEquals(1, eventRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
				"DISCO", String.valueOf(disk.getId())).stream()
				.filter(event -> "CAPTURA_QR_REGISTRADA".equals(event.getAccion())).count());
	}

	private Disco createDisk(String key) {
		Disco disk = new Disco();
		disk.setClave(key);
		disk.setEstado("Operativo");
		disk.setActivo(true);
		disk.setUnidadClave("UNIDAD-ORIGINAL");
		disk.setTerminalNombre("Terminal existente");
		return diskRepository.saveAndFlush(disk);
	}
}
