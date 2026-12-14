package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class OpcionesCatalogoApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void listsOptionsForInterventionActivityCatalog() throws Exception {
		mockMvc.perform(get("/api/catalogos/intervencion.actividad/opciones")
						.header("X-Test-Role", "Tecnico"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$").isArray());
	}

	@Test
	void persistsOptionsGloballyAndReturnsExistingValueForNormalizedDuplicate() throws Exception {
		String response = mockMvc.perform(post("/api/catalogos/disco.marca/opciones")
						.header("X-Test-Role", "Tecnico")
						.contentType(MediaType.APPLICATION_JSON)
								.content("{\"valor\":\"  Reparación Integral  \"}"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.valor").value("Reparación Integral"))
				.andExpect(jsonPath("$.catalogo").value("disco.marca"))
				.andExpect(jsonPath("$.creadaPor").value("test"))
				.andReturn().getResponse().getContentAsString();
		Number createdId = com.jayway.jsonpath.JsonPath.read(response, "$.id");

		mockMvc.perform(post("/api/catalogos/disco.marca/opciones")
						.header("X-Test-Role", "Supervisor")
						.contentType(MediaType.APPLICATION_JSON)
								.content("{\"valor\":\"reparacion   integral\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(createdId.intValue()))
				.andExpect(jsonPath("$.valor").value("Reparación Integral"));

		mockMvc.perform(get("/api/catalogos/disco.marca/opciones")
						.header("X-Test-Role", "Consulta")
						.header("X-Test-User", "otra-terminal"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(createdId.intValue()));
	}

	@Test
	void rejectsUnapprovedCatalogsBlankValuesAndReadOnlyCreation() throws Exception {
		mockMvc.perform(get("/api/catalogos/disco.estado/opciones"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/catalogos/disco.marca/opciones")
						.header("X-Test-Role", "Tecnico")
						.contentType(MediaType.APPLICATION_JSON)
								.content("{\"valor\":\"   \"}"))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/catalogos/disco.marca/opciones")
						.header("X-Test-Role", "Consulta")
						.contentType(MediaType.APPLICATION_JSON)
								.content("{\"valor\":\"Marca no autorizada\"}"))
				.andExpect(status().isForbidden());
	}
}
