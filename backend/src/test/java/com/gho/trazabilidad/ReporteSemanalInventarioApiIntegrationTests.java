package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReporteSemanalInventarioApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void generatesAnIdempotentWeeklyReportAvailableForDownload() throws Exception {
		String key = "WEEKLY-" + System.nanoTime();
		mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","marca":"Seagate","modelo":"Test","capacidadGb":1000,"estado":"Operativo"}
								""".formatted(key)))
				.andExpect(status().isCreated());

		MvcResult generated = mockMvc.perform(post("/api/reportes/inventario-semanal/generar")
						.header("X-Test-Role", "Administrador"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.cantidadDiscos").value(org.hamcrest.Matchers.greaterThan(0)))
				.andReturn();
		long reportId = ((Number) com.jayway.jsonpath.JsonPath.read(
				generated.getResponse().getContentAsString(), "$.id")).longValue();

		mockMvc.perform(post("/api/reportes/inventario-semanal/generar").header("X-Test-Role", "Administrador"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(reportId));

		mockMvc.perform(get("/api/reportes/inventario-semanal"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(reportId));
		mockMvc.perform(get("/api/reportes/inventario-semanal/{id}/contenido", reportId))
				.andExpect(status().isOk())
				.andExpect(content().contentType("text/csv;charset=UTF-8"))
				.andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("inventario-semanal-")))
				.andExpect(content().string(org.hamcrest.Matchers.containsString(key)));
	}
}
