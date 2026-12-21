package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class InventarioApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void reservesAvailableDiskAndBlocksAssignmentUntilReleased() throws Exception {
		MvcResult locationBaseline = mockMvc.perform(put("/api/inventario/politicas")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"ubicacion":"Atlacomulco","stockMinimo":0,"stockMaximo":1,"puntoReorden":0}
								"""))
				.andExpect(status().isOk())
				.andReturn();
		String locationBaselineSummary = locationBaseline.getResponse().getContentAsString();
		int totalAtLocationBefore = com.jayway.jsonpath.JsonPath.read(locationBaselineSummary, "$.total");
		int availableAtLocationBefore = com.jayway.jsonpath.JsonPath.read(locationBaselineSummary, "$.disponibles");
		MvcResult baseline = mockMvc.perform(get("/api/inventario/resumen"))
				.andExpect(status().isOk())
				.andReturn();
		String baselineSummary = baseline.getResponse().getContentAsString();
		int availableBefore = com.jayway.jsonpath.JsonPath.read(baselineSummary, "$.disponibles");
		int reservedBefore = com.jayway.jsonpath.JsonPath.read(baselineSummary, "$.reservados");
		int reservationsBefore = com.jayway.jsonpath.JsonPath.read(baselineSummary, "$.reservas.length()");
		String key = "INV-RES-" + System.nanoTime();
		long diskId = createDisk(key);

		mockMvc.perform(put("/api/inventario/politicas")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"ubicacion":"Atlacomulco","stockMinimo":%d,"stockMaximo":%d,"puntoReorden":%d}
								""".formatted(availableAtLocationBefore + 2, availableAtLocationBefore + 10,
								availableAtLocationBefore + 3)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.bajoMinimo").value(true))
				.andExpect(jsonPath("$.requiereReorden").value(true))
				.andExpect(jsonPath("$.total").value(totalAtLocationBefore + 1))
				.andExpect(jsonPath("$.disponibles").value(availableAtLocationBefore + 1));

		MvcResult reservation = mockMvc.perform(post("/api/inventario/reservas")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"destino":"Terminal Norte","motivo":"Solicitud de reemplazo"}
								""".formatted(diskId)))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.clave").value(key))
				.andExpect(jsonPath("$.estado").value("ACTIVA"))
				.andReturn();
		Number reservationId = com.jayway.jsonpath.JsonPath.read(reservation.getResponse().getContentAsString(), "$.id");

		mockMvc.perform(get("/api/inventario/resumen"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.reservados").value(reservedBefore + 1))
				.andExpect(jsonPath("$.disponibles").value(availableBefore))
				.andExpect(jsonPath("$.reservas.length()").value(reservationsBefore + 1));

		mockMvc.perform(post("/api/movimientos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"tipo":"ASIGNACION","terminal":"Terminal Norte","responsable":"Tecnico","motivo":"Asignación de inventario reservada","fecha":"2026-10-29"}
								""".formatted(diskId)))
				.andExpect(status().isConflict());

		mockMvc.perform(put("/api/discos/{id}", diskId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","estado":"Operativo","terminal":"Terminal Norte"}
								""".formatted(key)))
				.andExpect(status().isConflict());

		mockMvc.perform(patch("/api/discos/{id}/ciclo-vida", diskId)
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"etapa":"Asignado","motivo":"Asignación de disco reservado"}
								"""))
				.andExpect(status().isConflict());

		mockMvc.perform(patch("/api/inventario/reservas/{id}/liberar", reservationId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("LIBERADA"));

		mockMvc.perform(get("/api/inventario/resumen"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.reservados").value(reservedBefore))
				.andExpect(jsonPath("$.disponibles").value(availableBefore + 1))
				.andExpect(jsonPath("$.reservas.length()").value(reservationsBefore));
	}

	@Test
	void rejectsInconsistentStockThresholds() throws Exception {
		mockMvc.perform(put("/api/inventario/politicas")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"ubicacion":"Terminal Umbral","stockMinimo":5,"stockMaximo":3,"puntoReorden":4}
								"""))
				.andExpect(status().isBadRequest());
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
}
