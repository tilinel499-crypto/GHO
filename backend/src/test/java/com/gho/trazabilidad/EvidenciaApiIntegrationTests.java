package com.gho.trazabilidad;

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

		mockMvc.perform(delete("/api/evidencias/{id}", id)).andExpect(status().isNoContent());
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
}
