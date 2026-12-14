package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PreferenciasYComentariosApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;
	@Autowired private UsuarioRepository users;
	@Autowired private RolRepository roles;
	@Autowired private PasswordEncoder passwordEncoder;

	@Test
	void persistsUserPreferencesAndSupportsSavedFiltersAndDrafts() throws Exception {
		mockMvc.perform(put("/api/preferencias")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"FILTRO","clave":"discos-disponibles","valor":"{\\"estado\\":\\"Disponible\\",\\"terminal\\":\\"Almacén central\\"}"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.tipo").value("FILTRO"))
				.andExpect(jsonPath("$.clave").value("discos-disponibles"));

		mockMvc.perform(put("/api/preferencias")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"BORRADOR","clave":"disco-nuevo","valor":"{\\"clave\\":\\"DRAFT-1\\"}"}
								"""))
				.andExpect(status().isOk());

		mockMvc.perform(get("/api/preferencias").param("tipo", "FILTRO"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].valor").value("{\"estado\":\"Disponible\",\"terminal\":\"Almacén central\"}"));

		mockMvc.perform(delete("/api/preferencias/FILTRO/discos-disponibles"))
				.andExpect(status().isNoContent());
		mockMvc.perform(get("/api/preferencias").param("tipo", "FILTRO"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void storesImmutableInternalCommentsForARecord() throws Exception {
		mockMvc.perform(post("/api/comentarios")
						.header("X-Test-Role", "Tecnico")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"D-100","contenido":"Confirmar etiqueta física en almacén."}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.usuario").value("test"))
				.andExpect(jsonPath("$.contenido").value("Confirmar etiqueta física en almacén."));

		mockMvc.perform(get("/api/comentarios").param("tipo", "DISCO").param("id", "D-100"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].idRegistro").value("D-100"));

		mockMvc.perform(post("/api/comentarios")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"NO_VALIDO","id":"D-100","contenido":"Texto"}
								"""))
				.andExpect(status().isBadRequest());
	}

	@Test
	void threadsPrivateNotesAndNotifiesMentionedUsersWithRoleBasedVisibility() throws Exception {
		String mentionedUsername = "mention-" + System.nanoTime();
		Rol supervisorRole = roles.findByNombre("Supervisor").orElseGet(() -> {
			Rol role = new Rol();
			role.setNombre("Supervisor");
			return roles.save(role);
		});
		Usuario mentionedUser = new Usuario();
		mentionedUser.setNombre("Supervisor mencionado");
		mentionedUser.setUsername(mentionedUsername);
		mentionedUser.setPassword(passwordEncoder.encode("PruebaSegura-2026!"));
		mentionedUser.setRol(supervisorRole);
		mentionedUser.setActivo(true);
		mentionedUser.setFechaCreacion(LocalDateTime.now());
		users.save(mentionedUser);

		String privateResponse = mockMvc.perform(post("/api/comentarios")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"D-200","contenido":"Revisar el expediente con @%s","privado":true,"importante":true}
								""".formatted(mentionedUsername)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.privado").value(true))
				.andExpect(jsonPath("$.importante").value(true))
				.andReturn().getResponse().getContentAsString();
		Number commentId = com.jayway.jsonpath.JsonPath.read(privateResponse, "$.id");

		mockMvc.perform(get("/api/comentarios")
						.header("X-Test-Role", "Tecnico")
						.param("tipo", "DISCO").param("id", "D-200"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(0));
		mockMvc.perform(get("/api/comentarios").header("X-Test-Role", "Administrador")
						.param("tipo", "DISCO").param("id", "D-200"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(commentId.intValue()));

		mockMvc.perform(post("/api/comentarios")
						.header("X-Test-Role", "Tecnico")
						.header("X-Test-User", mentionedUsername)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"D-200","contenido":"No autorizado","comentarioPadreId":%d}
								""".formatted(commentId.longValue())))
				.andExpect(status().isNotFound());

		String replyResponse = mockMvc.perform(post("/api/comentarios")
						.header("X-Test-Role", "Supervisor")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"D-200","contenido":"Seguimiento registrado","comentarioPadreId":%d}
								""".formatted(commentId.longValue())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.comentarioPadreId").value(commentId.intValue()))
				.andReturn().getResponse().getContentAsString();
		Number replyId = com.jayway.jsonpath.JsonPath.read(replyResponse, "$.id");

		mockMvc.perform(get("/api/comentarios/notificaciones").header("X-Test-User", mentionedUsername))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].comentarioId").value(commentId.intValue()))
				.andExpect(jsonPath("$[0].leida").value(false));
		Number notificationId = com.jayway.jsonpath.JsonPath.read(
				mockMvc.perform(get("/api/comentarios/notificaciones").header("X-Test-User", mentionedUsername))
						.andReturn().getResponse().getContentAsString(), "$[0].id");
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
						"/api/comentarios/notificaciones/{id}/leida", notificationId.longValue())
						.header("X-Test-User", mentionedUsername))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.leida").value(true));

		mockMvc.perform(post("/api/comentarios")
						.header("X-Test-Role", "Tecnico")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"DISCO","id":"D-200","contenido":"No puede fijar","importante":true}
								"""))
				.andExpect(status().isForbidden());
	}
}
