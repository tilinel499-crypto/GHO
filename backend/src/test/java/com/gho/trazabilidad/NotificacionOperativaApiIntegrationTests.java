package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class NotificacionOperativaApiIntegrationTests {
	private static final String TERMINAL_NORTE = "Terminal demostrativa Norte";

	@Autowired private MockMvc mockMvc;

	@Test
	void diskRegistrationNotifiesItsChiefAndAllManagersButNotAnotherChief() throws Exception {
		String suffix = UUID.randomUUID().toString().substring(0, 8);
		String diskKey = "QA-NOTIF-" + suffix;
		String technician = "qa-tech-" + suffix;
		String chief = "qa-chief-" + suffix;
		String otherChief = "qa-other-chief-" + suffix;
		String manager = "qa-manager-" + suffix;

		mockMvc.perform(get("/api/discos")
						.header("X-Test-Role", "Jefe")
						.header("X-Test-User", chief)
						.header("X-Test-Terminal", TERMINAL_NORTE))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/discos")
						.header("X-Test-Role", "Jefe")
						.header("X-Test-User", otherChief)
						.header("X-Test-Terminal", "Terminal Sur"))
				.andExpect(status().isOk());
		mockMvc.perform(get("/api/discos")
						.header("X-Test-Role", "Gerente")
						.header("X-Test-User", manager)
						.header("X-Test-Terminal", TERMINAL_NORTE))
				.andExpect(status().isOk());

		mockMvc.perform(post("/api/discos")
						.header("X-Test-Role", "Tecnico")
						.header("X-Test-User", technician)
						.header("X-Test-Terminal", TERMINAL_NORTE)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","estado":"Nuevo","terminal":"%s"}
								""".formatted(diskKey, TERMINAL_NORTE)))
				.andExpect(status().isCreated());

		mockMvc.perform(get("/api/notificaciones/operativas")
						.header("X-Test-Role", "Jefe")
						.header("X-Test-User", chief)
						.header("X-Test-Terminal", TERMINAL_NORTE))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].clave").value(diskKey));
		mockMvc.perform(get("/api/notificaciones/operativas")
						.header("X-Test-Role", "Jefe")
						.header("X-Test-User", otherChief)
						.header("X-Test-Terminal", "Terminal Sur"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(0)));

		mockMvc.perform(get("/api/notificaciones/operativas")
						.header("X-Test-Role", "Gerente")
						.header("X-Test-User", manager)
						.header("X-Test-Terminal", TERMINAL_NORTE))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].clave").value(diskKey));
	}
}
