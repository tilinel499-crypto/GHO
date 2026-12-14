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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ReemplazoAuditoriaImportacionApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void importsDisksAtomicallyAndExposesAuditEvents() throws Exception {
		String suffix = String.valueOf(System.nanoTime());
		String payload = """
				[
				  {"clave":"IMPORT-%s-A","numeroSerie":"IMPORT-SN-%s-A","estado":"Nuevo"},
				  {"clave":"IMPORT-%s-B","numeroSerie":"IMPORT-SN-%s-B","estado":"Operativo"}
				]
				""".formatted(suffix, suffix, suffix, suffix);

		mockMvc.perform(post("/api/discos/importar")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].clave").value("IMPORT-" + suffix + "-A"))
				.andExpect(jsonPath("$[1].clave").value("IMPORT-" + suffix + "-B"));

		mockMvc.perform(post("/api/discos/importar")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								[
								  {"clave":"IMPORT-DUP-%s","estado":"Nuevo"},
								  {"clave":"IMPORT-DUP-%s","estado":"Operativo"}
								]
								""".formatted(suffix, suffix)))
				.andExpect(status().isConflict());

		mockMvc.perform(get("/api/auditoria")
						.param("entidadTipo", "DISCO")
						.param("usuario", "test")
						.param("limite", "500"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.accion == 'IMPORTACION_CSV')]").isNotEmpty())
				.andExpect(jsonPath("$[0].entidadTipo").value("DISCO"))
				.andExpect(jsonPath("$[0].usuario").value("test"));
	}

	@Test
	void recordsChangedDiskFieldsWithBeforeAndAfterValues() throws Exception {
		String key = "AUDIT-UPDATE-" + System.nanoTime();
		long diskId = createDisk(key);

		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/discos/{id}", diskId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","numeroSerie":"SN-%s","estado":"En observacion","terminal":"Terminal Sur"}
								""".formatted(key, key)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("En observacion"));

		mockMvc.perform(get("/api/auditoria").param("entidadTipo", "DISCO").param("usuario", "test").param("limite", "500"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.accion == 'CAMPO_ACTUALIZADO' && @.nota == 'estado' && @.valorAnterior == 'Operativo' && @.valorNuevo == 'En observacion')]").isNotEmpty())
				.andExpect(jsonPath("$[?(@.accion == 'CAMPO_ACTUALIZADO' && @.nota == 'terminal' && @.valorNuevo == 'Terminal Sur')]").isNotEmpty());
	}

	@Test
	void tracksReplacementFromRequestThroughLinkedDiskClosure() throws Exception {
		String suffix = String.valueOf(System.nanoTime());
		long oldDiskId = createDisk("REPLACE-OLD-" + suffix);
		long newDiskId = createDisk("REPLACE-NEW-" + suffix);

		MvcResult created = mockMvc.perform(post("/api/reemplazos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoRetiradoId":%d,"causa":"Falla SMART confirmada","responsable":"Equipo técnico","costoEstimado":3400}
								""".formatted(oldDiskId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapa").value("Solicitud"))
				.andExpect(jsonPath("$.causa").value("Falla SMART confirmada"))
				.andExpect(jsonPath("$.costoEstimado").value(3400))
				.andReturn();
		Number replacementId = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");

		mockMvc.perform(post("/api/reemplazos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoRetiradoId":%d,"causa":"Solicitud duplicada","responsable":"Equipo técnico"}
								""".formatted(oldDiskId)))
				.andExpect(status().isConflict());

		advance(replacementId.longValue(), "Aprobacion", null);
		advance(replacementId.longValue(), "Asignacion", null);

		mockMvc.perform(patch("/api/reemplazos/{id}/etapa", replacementId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"etapa\":\"Cierre\"}"))
				.andExpect(status().isConflict());

		mockMvc.perform(patch("/api/reemplazos/{id}/etapa", replacementId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"etapa":"Cambio","discoNuevoId":%d}
								""".formatted(newDiskId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.discoNuevoId").value(newDiskId))
				.andExpect(jsonPath("$.discoNuevoClave").value("REPLACE-NEW-" + suffix));

		mockMvc.perform(patch("/api/reemplazos/{id}/etapa", replacementId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"etapa\":\"Cierre\",\"costoReal\":3299.50}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapa").value("Cierre"))
				.andExpect(jsonPath("$.costoReal").value(3299.5))
				.andExpect(jsonPath("$.fechaCierre").isNotEmpty());

		mockMvc.perform(get("/api/reemplazos"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(replacementId.intValue()))
				.andExpect(jsonPath("$[0].discoRetiradoId").value(oldDiskId))
				.andExpect(jsonPath("$[0].discoNuevoId").value(newDiskId));

		mockMvc.perform(get("/api/auditoria").param("entidadTipo", "DISCO").param("limite", "500"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.accion == 'ETAPA_REEMPLAZO_ACTUALIZADA')]").isNotEmpty())
				.andExpect(jsonPath("$[?(@.accion == 'DISCO_RELACIONADO_A_REEMPLAZO')]").isNotEmpty());
	}

	private long createDisk(String key) throws Exception {
		MvcResult created = mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","numeroSerie":"SN-%s","estado":"Operativo"}
								""".formatted(key, key)))
				.andExpect(status().isCreated())
				.andReturn();
		Number id = com.jayway.jsonpath.JsonPath.read(created.getResponse().getContentAsString(), "$.id");
		return id.longValue();
	}

	private void advance(long id, String stage, Long newDiskId) throws Exception {
		String body = newDiskId == null
				? """
						{"etapa":"%s"}
						""".formatted(stage)
				: """
						{"etapa":"%s","discoNuevoId":%d}
						""".formatted(stage, newDiskId);
		mockMvc.perform(patch("/api/reemplazos/{id}/etapa", id)
						.contentType(MediaType.APPLICATION_JSON)
						.content(body))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapa").value(stage));
	}
}
