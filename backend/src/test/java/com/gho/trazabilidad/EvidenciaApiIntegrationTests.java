package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.IntervencionTecnica;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.time.LocalDateTime;
import java.util.UUID;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EvidenciaApiIntegrationTests {
	private static final Path STORAGE_DIRECTORY = createStorageDirectory();

	@Autowired
	private MockMvc mockMvc;
	@Autowired private UnidadRepository unidadRepository;
	@Autowired private IntervencionTecnicaRepository interventionRepository;

	@DynamicPropertySource
	static void configureEvidenceStorage(DynamicPropertyRegistry registry) {
		registry.add("gho.evidence.directory", STORAGE_DIRECTORY::toString);
	}

	@Test
	void uploadsListsDownloadsAndDeletesEvidence() throws Exception {
		byte[] png = {(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A};
		MockMultipartFile upload = new MockMultipartFile("archivo", "disk-proof.png", "image/png", png);

		String response = mockMvc.perform(multipart("/api/evidencias")
						.file(upload)
						.param("tipo", "DISCO")
						.param("id", "D-001"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipoObjetivo").value("DISCO"))
				.andExpect(jsonPath("$.idObjetivo").value("D-001"))
				.andExpect(jsonPath("$.nombre").value("disk-proof.png"))
				.andReturn().getResponse().getContentAsString();
		long id = ((Number) com.jayway.jsonpath.JsonPath.read(response, "$.id")).longValue();

		mockMvc.perform(get("/api/evidencias").param("tipo", "DISCO").param("id", "D-001"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(id));

		mockMvc.perform(get("/api/evidencias/{id}/contenido", id))
				.andExpect(status().isOk())
				.andExpect(content().contentType(MediaType.IMAGE_PNG))
				.andExpect(content().bytes(png));

		mockMvc.perform(delete("/api/evidencias/{id}", id).header("X-Test-Role", "Administrador"))
				.andExpect(status().isNoContent());
		mockMvc.perform(get("/api/evidencias").param("tipo", "DISCO").param("id", "D-001"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void rejectsFilesWithoutAnAllowedContentSignature() throws Exception {
		MockMultipartFile upload = new MockMultipartFile("archivo", "script.svg", "image/svg+xml",
				"<svg onload='alert(1)'/>".getBytes(java.nio.charset.StandardCharsets.UTF_8));

		mockMvc.perform(multipart("/api/evidencias")
						.file(upload)
						.param("tipo", "DISCO")
						.param("id", "D-002"))
				.andExpect(status().isUnsupportedMediaType());
	}

	@Test
	void acceptsCsvAndXlsxDocumentsForOperationalRecords() throws Exception {
		MockMultipartFile csv = new MockMultipartFile("archivo", "recepcion.csv", "text/csv",
				"clave,estado\r\nHDD-900,Disponible\r\n".getBytes(StandardCharsets.UTF_8));
		mockMvc.perform(multipart("/api/evidencias").file(csv).param("tipo", "MOVIMIENTO").param("id", "MOVE-900"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipoObjetivo").value("MOVIMIENTO"))
				.andExpect(jsonPath("$.tipoContenido").value("text/csv"));

		MockMultipartFile xlsx = new MockMultipartFile("archivo", "inventario.xlsx",
				"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", validXlsx());
		mockMvc.perform(multipart("/api/evidencias").file(xlsx).param("tipo", "RECEPCION").param("id", "REC-900"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipoObjetivo").value("RECEPCION"))
				.andExpect(jsonPath("$.tipoContenido").value("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"));

		mockMvc.perform(multipart("/api/evidencias").file(csv).param("tipo", "SOLICITUD").param("id", "SOL-900"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipoObjetivo").value("SOLICITUD"));

		MockMultipartFile fakeXlsx = new MockMultipartFile("archivo", "fake.xlsx", "application/octet-stream",
				"not a workbook".getBytes(StandardCharsets.UTF_8));
		mockMvc.perform(multipart("/api/evidencias").file(fakeXlsx).param("tipo", "REEMPLAZO").param("id", "REP-900"))
				.andExpect(status().isUnsupportedMediaType());
	}

	@Test
	void privateCommentAttachmentsAreVisibleOnlyToModerators() throws Exception {
		String comment = mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/comentarios")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"PRIVATE-EVIDENCE-1","contenido":"Adjunto confidencial","privado":true}
								"""))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		Number commentIdValue = com.jayway.jsonpath.JsonPath.read(comment, "$.id");
		String commentId = String.valueOf(commentIdValue.longValue());
		MockMultipartFile upload = new MockMultipartFile("archivo", "private.csv", "text/csv",
				"tipo,detalle\r\nprueba,confidencial\r\n".getBytes(StandardCharsets.UTF_8));

		mockMvc.perform(multipart("/api/evidencias").file(upload).param("tipo", "COMENTARIO").param("id", commentId)
						.header("X-Test-Role", "Tecnico"))
				.andExpect(status().isNotFound());

		String evidence = mockMvc.perform(multipart("/api/evidencias").file(upload)
						.param("tipo", "COMENTARIO").param("id", commentId)
						.header("X-Test-Role", "Administrador"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		long evidenceId = ((Number) com.jayway.jsonpath.JsonPath.read(evidence, "$.id")).longValue();
		mockMvc.perform(get("/api/evidencias").param("tipo", "COMENTARIO").param("id", commentId)
						.header("X-Test-Role", "Tecnico"))
				.andExpect(status().isNotFound());
		mockMvc.perform(get("/api/evidencias").param("tipo", "COMENTARIO").param("id", commentId)
						.header("X-Test-Role", "Supervisor"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));
		mockMvc.perform(get("/api/evidencias/{id}/contenido", evidenceId)
						.header("X-Test-Role", "Tecnico"))
				.andExpect(status().isNotFound());
	}

	@Test
	void interventionEvidenceIsOwnedByTheTechnicianAndReadOnlyForSupervisors() throws Exception {
		Unidad unit = new Unidad();
		unit.setClave("BUS-EVIDENCE-" + UUID.randomUUID().toString().substring(0, 8));
		unit.setNombre("Autobús de evidencia");
		unit.setEstado("Activa");
		unit.setActivo(true);
		unit.setFechaCreacion(LocalDateTime.now());
		unit = unidadRepository.saveAndFlush(unit);
		IntervencionTecnica intervention = new IntervencionTecnica();
		intervention.setUnidad(unit);
		intervention.setTecnico("intervention-owner");
		intervention.setActividad("Diagnóstico");
		intervention.setMotivo("Prueba de evidencia");
		intervention.setResultado("En revisión");
		intervention.setEstado("En proceso");
		intervention.setFechaInicio(LocalDateTime.now());
		intervention = interventionRepository.saveAndFlush(intervention);
		String interventionId = intervention.getId().toString();
		MockMultipartFile upload = new MockMultipartFile("archivo", "prueba.csv", "text/csv",
				"fecha,resultado\r\n2026-11-27,correcto\r\n".getBytes(StandardCharsets.UTF_8));

		String saved = mockMvc.perform(multipart("/api/evidencias").file(upload)
						.param("tipo", "INTERVENCION").param("id", interventionId)
						.header("X-Test-Role", "Tecnico")
						.header("X-Test-User", "intervention-owner"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipoObjetivo").value("INTERVENCION"))
				.andReturn().getResponse().getContentAsString();
		long evidenceId = ((Number) com.jayway.jsonpath.JsonPath.read(saved, "$.id")).longValue();

		mockMvc.perform(multipart("/api/evidencias").file(upload)
						.param("tipo", "INTERVENCION").param("id", interventionId)
						.header("X-Test-Role", "Tecnico")
						.header("X-Test-User", "other-technician"))
				.andExpect(status().isNotFound());

		mockMvc.perform(get("/api/evidencias").param("tipo", "INTERVENCION").param("id", interventionId)
						.header("X-Test-Role", "Supervisor"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1));

		mockMvc.perform(delete("/api/evidencias/{id}", evidenceId).header("X-Test-Role", "Supervisor"))
				.andExpect(status().isForbidden());
		mockMvc.perform(delete("/api/evidencias/{id}", evidenceId).header("X-Test-Role", "Administrador"))
				.andExpect(status().isNoContent());
	}

	@AfterAll
	static void removeTestFiles() throws IOException {
		try (var paths = Files.walk(STORAGE_DIRECTORY)) {
			for (Path path : paths.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
		}
	}

	private static Path createStorageDirectory() {
		try {
			return Files.createTempDirectory("gho-evidence-api-tests-");
		} catch (IOException error) {
			throw new ExceptionInInitializerError(error);
		}
	}

	private static byte[] validXlsx() throws IOException {
		ByteArrayOutputStream bytes = new ByteArrayOutputStream();
		try (ZipOutputStream zip = new ZipOutputStream(bytes)) {
			zip.putNextEntry(new ZipEntry("[Content_Types].xml"));
			zip.write("<Types/>".getBytes(StandardCharsets.UTF_8));
			zip.closeEntry();
			zip.putNextEntry(new ZipEntry("xl/workbook.xml"));
			zip.write("<workbook/>".getBytes(StandardCharsets.UTF_8));
			zip.closeEntry();
		}
		return bytes.toByteArray();
	}
}
