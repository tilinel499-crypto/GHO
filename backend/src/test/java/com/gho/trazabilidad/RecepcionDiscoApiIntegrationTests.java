package com.gho.trazabilidad;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RecepcionDiscoApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Test
	void tracksReceiptReviewAndFinalExit() throws Exception {
		String key = "RECEPTION-" + System.nanoTime();
		MvcResult disk = mockMvc.perform(post("/api/discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"clave":"%s","numeroSerie":"SN-%s","estado":"Operativo","terminal":"Terminal Norte"}
								""".formatted(key, key)))
				.andExpect(status().isCreated())
				.andReturn();
		Number diskId = com.jayway.jsonpath.JsonPath.read(disk.getResponse().getContentAsString(), "$.id");
		String payload = """
				{"discoId":%d,"terminal":"Terminal Norte","recibidoPor":"Tecnico turno","condicionLlegada":"Carcasa íntegra","fechaRecepcion":"%s","checklist":["serial","condition","documents","location"]}
				""".formatted(diskId.longValue(), LocalDateTime.now().withNano(0));
		mockMvc.perform(post("/api/recepciones-discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"discoId":%d,"terminal":"Terminal Norte","recibidoPor":"Tecnico turno","condicionLlegada":"Carcasa íntegra","fechaRecepcion":"%s","checklist":["serial"]}
								""".formatted(diskId.longValue(), LocalDateTime.now().withNano(0))))
				.andExpect(status().isBadRequest());

		String receiptResponse = mockMvc.perform(post("/api/recepciones-discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.discoClave").value(key))
				.andExpect(jsonPath("$.estado").value("Recibido"))
				.andExpect(jsonPath("$.checklist.length()").value(4))
				.andReturn().getResponse().getContentAsString();
		Number receiptId = com.jayway.jsonpath.JsonPath.read(receiptResponse, "$.id");
		mockMvc.perform(get("/api/discos/{id}", diskId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapaCicloVida").value("Pendiente de revisión"));

		mockMvc.perform(post("/api/recepciones-discos")
						.contentType(MediaType.APPLICATION_JSON)
						.content(payload))
				.andExpect(status().isConflict());

		mockMvc.perform(patch("/api/recepciones-discos/{id}/estado", receiptId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"estado":"En revisión","responsable":"Tecnico turno","nota":"Inspección iniciada en taller"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("En revisión"))
				.andExpect(jsonPath("$.fechaSalida").value(org.hamcrest.Matchers.nullValue()));
		mockMvc.perform(get("/api/discos/{id}", diskId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapaCicloVida").value("En revisión"));

		mockMvc.perform(patch("/api/recepciones-discos/{id}/estado", receiptId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"estado":"Salida registrada","responsable":"Supervisor turno","nota":"Disco devuelto a operación"}
								"""))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("Salida registrada"))
				.andExpect(jsonPath("$.fechaSalida").isNotEmpty())
				.andExpect(jsonPath("$.notaSalida").value("Disco devuelto a operación"));
		mockMvc.perform(get("/api/discos/{id}", diskId.longValue()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.etapaCicloVida").value("Asignado"));

		mockMvc.perform(get("/api/recepciones-discos"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[0].id").value(receiptId.intValue()));

		mockMvc.perform(patch("/api/recepciones-discos/{id}/estado", receiptId.longValue())
						.contentType(MediaType.APPLICATION_JSON)
						.content("""
								{"estado":"Devuelto","responsable":"Supervisor turno","nota":"Cambio posterior no permitido"}
								"""))
				.andExpect(status().isConflict());
	}
}
