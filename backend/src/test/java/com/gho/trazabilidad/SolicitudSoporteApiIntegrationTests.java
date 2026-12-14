package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class SolicitudSoporteApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void approvalCreatesLinkedWorkOrderAndAllowsRequestConversation() throws Exception {
		String key = "HELP-" + System.nanoTime();
		String diskResponse = mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","numeroSerie":"SN-%s","estado":"Operativo","terminal":"Terminal Norte"}
								""".formatted(key, key)))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		Number diskId = com.jayway.jsonpath.JsonPath.read(diskResponse, "$.id");

		String requestResponse = mockMvc.perform(post("/api/solicitudes")
						.header("X-Test-User", "empleado")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"titulo":"Revisar SMART","descripcion":"El disco presenta lecturas intermitentes en el monitoreo.","prioridad":"Alta"}
								""".formatted(diskId.longValue())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.folio").isNotEmpty())
				.andExpect(jsonPath("$.estado").value("PENDIENTE_APROBACION"))
				.andReturn().getResponse().getContentAsString();
		Number requestId = com.jayway.jsonpath.JsonPath.read(requestResponse, "$.id");

		mockMvc.perform(patch("/api/solicitudes/{id}/decision", requestId.longValue())
						.header("X-Test-Role", "Tecnico")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"decision":"APROBAR","responsable":"tecnico"}
								"""))
				.andExpect(status().isForbidden());

		String dueDate = LocalDate.now().plusDays(2).toString();
		String approved = mockMvc.perform(patch("/api/solicitudes/{id}/decision", requestId.longValue())
						.header("X-Test-Role", "Supervisor")
						.header("X-Test-User", "supervisor")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"decision":"APROBAR","responsable":"tecnico turno","fechaVencimiento":"%s","nota":"Revisión prioritaria"}
								""".formatted(dueDate)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("APROBADA"))
				.andExpect(jsonPath("$.aprobador").value("supervisor"))
				.andExpect(jsonPath("$.ordenTrabajoId").isNumber())
				.andReturn().getResponse().getContentAsString();
		Number orderId = com.jayway.jsonpath.JsonPath.read(approved, "$.ordenTrabajoId");

		mockMvc.perform(get("/api/ordenes-trabajo/{id}", orderId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.activo").value(key))
				.andExpect(jsonPath("$.responsable").value("tecnico turno"))
				.andExpect(jsonPath("$.estado").value("Pendiente"));
		mockMvc.perform(get("/api/solicitudes/{id}", requestId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.ordenTrabajoId").value(orderId.intValue()));

		mockMvc.perform(post("/api/comentarios")
						.header("X-Test-User", "empleado")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"tipo":"SOLICITUD","id":"%d","contenido":"Agrego contexto para el técnico asignado.","privado":false,"importante":false}
								""".formatted(requestId.longValue())))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.tipo").value("SOLICITUD"));
	}

	@Test
	void rejectedRequestRequiresReasonAndCannotBeDecidedTwice() throws Exception {
		String key = "HELP-REJECT-" + System.nanoTime();
		String diskResponse = mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","numeroSerie":"SN-%s","estado":"Operativo","terminal":"Terminal Norte"}
								""".formatted(key, key)))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		Number diskId = com.jayway.jsonpath.JsonPath.read(diskResponse, "$.id");
		String requestResponse = mockMvc.perform(post("/api/solicitudes")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"titulo":"Revisar disco","descripcion":"Se requiere verificar el disco en sitio.","prioridad":"Media"}
								""".formatted(diskId.longValue())))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		Number requestId = com.jayway.jsonpath.JsonPath.read(requestResponse, "$.id");

		mockMvc.perform(patch("/api/solicitudes/{id}/decision", requestId.longValue())
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"decision":"RECHAZAR","nota":"No"}
								"""))
				.andExpect(status().isBadRequest());
		mockMvc.perform(patch("/api/solicitudes/{id}/decision", requestId.longValue())
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"decision":"RECHAZAR","nota":"No procede; faltan datos de diagnóstico."}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("RECHAZADA"));
		mockMvc.perform(patch("/api/solicitudes/{id}/decision", requestId.longValue())
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"decision":"APROBAR","responsable":"tecnico"}
								"""))
				.andExpect(status().isConflict());
	}
}
