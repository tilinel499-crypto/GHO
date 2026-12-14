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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ActualizacionMasivaDiscosApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void updatesSelectedDisksAndAuditsEachChangedField() throws Exception {
		long firstId = createDisk("BULK-A-" + System.nanoTime());
		long secondId = createDisk("BULK-B-" + System.nanoTime());

		mockMvc.perform(post("/api/discos/actualizacion-masiva")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoIds":[%d,%d],"terminal":"Terminal Norte","responsableRevision":"Equipo GHO","motivo":"Reubicación autorizada"}
								""".formatted(firstId, secondId)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].terminal").value("Terminal Norte"))
				.andExpect(jsonPath("$[0].terminalPropietaria").value("Atlacomulco"))
				.andExpect(jsonPath("$[1].terminalPropietaria").value("Atlacomulco"))
				.andExpect(jsonPath("$[1].responsableRevision").value("Equipo GHO"));

		mockMvc.perform(get("/api/discos/{id}/eventos", firstId))
				.andExpect(status().isOk())
				.andExpect(content().string(containsString("EDICION_MASIVA")))
				.andExpect(content().string(containsString("Reubicación autorizada · Campo: terminal")));
	}

	@Test
	void rejectsRequestsWithoutChangesAndDuplicateIds() throws Exception {
		long diskId = createDisk("BULK-INVALID-" + System.nanoTime());

		mockMvc.perform(post("/api/discos/actualizacion-masiva")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoIds":[%d],"motivo":"No hay campos"}
								""".formatted(diskId)))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/discos/actualizacion-masiva")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoIds":[%d,%d],"terminal":"Terminal Norte","motivo":"Prueba de duplicados"}
								""".formatted(diskId, diskId)))
				.andExpect(status().isBadRequest());
	}

	@Test
	void reservationPreventsBulkLocationChangeForEverySelectedDisk() throws Exception {
		long firstId = createDisk("BULK-ATOMIC-A-" + System.nanoTime());
		long secondId = createDisk("BULK-ATOMIC-B-" + System.nanoTime());
		mockMvc.perform(post("/api/inventario/reservas")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"destino":"Terminal Sur","motivo":"Reserva para asignación"}
								""".formatted(secondId)))
				.andExpect(status().isCreated());

		mockMvc.perform(post("/api/discos/actualizacion-masiva")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoIds":[%d,%d],"terminal":"Terminal Sur","motivo":"Cambio de ubicación"}
								""".formatted(firstId, secondId)))
				.andExpect(status().isConflict());

		mockMvc.perform(get("/api/discos/{id}", firstId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.terminal").value("Atlacomulco"));
	}

	private long createDisk(String key) throws Exception {
		MvcResult created = mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","estado":"Operativo"}
								""".formatted(key)))
				.andExpect(status().isCreated())
				.andReturn();
		String location = created.getResponse().getHeader("Location");
		if (location == null) throw new AssertionError("POST response did not contain a Location header");
		return Long.parseLong(location.substring(location.lastIndexOf('/') + 1));
	}
}
