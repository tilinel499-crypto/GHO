package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;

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
	@Autowired private UsuarioRepository usuarioRepository;
	@Autowired private RolRepository rolRepository;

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
		Usuario chiefUser = usuarioRepository.findByUsername(chief).orElseThrow();
		Usuario managerUser = usuarioRepository.findByUsername(manager).orElseGet(() -> {
			Usuario created = new Usuario();
			created.setUsername(manager);
			created.setNombre(manager);
			created.setPassword("test-only-password");
			created.setActivo(true);
			created.setFechaCreacion(java.time.LocalDateTime.now());
			Rol managerRole = rolRepository.findByNombre("Gerente").orElseGet(() -> {
				Rol role = new Rol();
				role.setNombre("Gerente");
				return rolRepository.save(role);
			});
			created.setRol(managerRole);
			return created;
		});
		managerUser = usuarioRepository.saveAndFlush(managerUser);
		chiefUser.setJefe(managerUser);
		usuarioRepository.saveAndFlush(chiefUser);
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
