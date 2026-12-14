package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ProyectoInternoApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void managesProjectKanbanSubtasksDependenciesAndLinkedWorkOrders() throws Exception {
		String projectResponse = mockMvc.perform(post("/api/proyectos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"nombre":"Renovación terminal norte","objetivo":"Renovar discos con riesgo alto.","responsable":"supervisor","fechaInicio":"2026-11-04","fechaLimite":"2026-12-15"}
								"""))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.estado").value("Planeacion"))
				.andExpect(jsonPath("$.totalTareas").value(0))
				.andReturn().getResponse().getContentAsString();
		Number projectId = com.jayway.jsonpath.JsonPath.read(projectResponse, "$.id");

		String orderResponse = mockMvc.perform(post("/api/ordenes-trabajo")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Inspección HDD-500","activo":"HDD-500","activoTipo":"DISCO","terminal":"Terminal Norte","responsable":"tecnico","prioridad":"Alta","fecha":"2026-11-04"}
								"""))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		Number orderId = com.jayway.jsonpath.JsonPath.read(orderResponse, "$.id");

		String parentTaskResponse = mockMvc.perform(post("/api/proyectos/{id}/tareas", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Preparar inventario","descripcion":"Verificar discos y números de serie.","responsable":"tecnico","prioridad":"Alta","ordenTrabajoId":%d}
								""".formatted(orderId.longValue())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.ordenTrabajoId").value(orderId.intValue()))
				.andReturn().getResponse().getContentAsString();
		Number parentTaskId = com.jayway.jsonpath.JsonPath.read(parentTaskResponse, "$.id");

		String dependentTaskResponse = mockMvc.perform(post("/api/proyectos/{id}/tareas", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Ejecutar revisión","responsable":"tecnico2","prioridad":"Media","dependencias":[%d]}
								""".formatted(parentTaskId.longValue())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.dependencias[0]").value(parentTaskId.intValue()))
				.andReturn().getResponse().getContentAsString();
		Number dependentTaskId = com.jayway.jsonpath.JsonPath.read(dependentTaskResponse, "$.id");

		mockMvc.perform(post("/api/proyectos/{id}/tareas", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Contar equipos","responsable":"tecnico","prioridad":"Baja","tareaPadreId":%d}
								""".formatted(parentTaskId.longValue())))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tareaPadreId").value(parentTaskId.intValue()));

		mockMvc.perform(put("/api/proyectos/tareas/{id}/dependencias", parentTaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"dependencias":[%d]}
								""".formatted(dependentTaskId.longValue())))
				.andExpect(status().isConflict());

		String finishParent = """
				{"titulo":"Preparar inventario","descripcion":"Verificar discos y números de serie.","responsable":"tecnico","prioridad":"Alta","estado":"Finalizada","ordenTrabajoId":%d}
				""".formatted(orderId.longValue());
		mockMvc.perform(patch("/api/proyectos/tareas/{id}", parentTaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content(finishParent))
				.andExpect(status().isConflict());

		String subtaskResponse = mockMvc.perform(get("/api/proyectos/{id}/tareas", projectId.longValue()))
				.andExpect(status().isOk())
				.andReturn().getResponse().getContentAsString();
		Number subtaskId = com.jayway.jsonpath.JsonPath.read(subtaskResponse, "$[2].id");
		mockMvc.perform(patch("/api/proyectos/tareas/{id}", subtaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Contar equipos","responsable":"tecnico","prioridad":"Baja","estado":"Finalizada"}
								"""))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/proyectos/tareas/{id}", dependentTaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Ejecutar revisión","responsable":"tecnico2","prioridad":"Media","estado":"Finalizada"}
								"""))
				.andExpect(status().isConflict());
		mockMvc.perform(patch("/api/proyectos/tareas/{id}", parentTaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content(finishParent))
				.andExpect(status().isOk());
		mockMvc.perform(patch("/api/proyectos/tareas/{id}", dependentTaskId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Ejecutar revisión","responsable":"tecnico2","prioridad":"Media","estado":"Finalizada"}
								"""))
				.andExpect(status().isOk());

		mockMvc.perform(patch("/api/proyectos/{id}/estado", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"estado":"Finalizado"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("Finalizado"))
				.andExpect(jsonPath("$.totalTareas").value(3))
				.andExpect(jsonPath("$.tareasFinalizadas").value(3));
		mockMvc.perform(get("/api/proyectos/{id}/tareas", projectId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].ordenTrabajoId").value(orderId.intValue()));
		mockMvc.perform(get("/api/proyectos/{id}/ordenes-trabajo", projectId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(orderId.intValue()));
	}

	@Test
	void projectCannotBeFinalizedWhileTasksRemainOpen() throws Exception {
		String projectResponse = mockMvc.perform(post("/api/proyectos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"nombre":"Proyecto incompleto","responsable":"supervisor"}
								"""))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		Number projectId = com.jayway.jsonpath.JsonPath.read(projectResponse, "$.id");
		mockMvc.perform(post("/api/proyectos/{id}/tareas", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"titulo":"Tarea pendiente","responsable":"tecnico","prioridad":"Media"}
								"""))
						.andExpect(status().isCreated());
		mockMvc.perform(patch("/api/proyectos/{id}/estado", projectId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"estado":"Finalizado"}
								"""))
				.andExpect(status().isConflict());
	}
}
