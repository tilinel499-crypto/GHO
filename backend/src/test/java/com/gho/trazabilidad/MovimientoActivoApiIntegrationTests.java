package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.MovimientoActivoRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class MovimientoActivoApiIntegrationTests {
	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private DiscoRepository discoRepository;

	@Autowired
	private MovimientoActivoRepository movimientoRepository;

	@Autowired
	private EventoOperativoRepository eventoRepository;

	@Autowired
	private TerminalRepository terminalRepository;

	@Autowired
	private UnidadRepository unidadRepository;

	@Test
	void transfersAndRetiresDiskWithoutDeletingHistory() throws Exception {
		Terminal destination = new Terminal();
		destination.setNombre("Terminal destino");
		destination.setEstado("Activa");
		destination.setActivo(true);
		destination.setFechaCreacion(LocalDateTime.now());
		destination = terminalRepository.saveAndFlush(destination);
		Unidad destinationUnit = new Unidad();
		destinationUnit.setClave("UNIDAD-02");
		destinationUnit.setNombre("Unidad de prueba");
		destinationUnit.setEstado("Activa");
		destinationUnit.setActivo(true);
		destinationUnit.setTerminal(destination);
		destinationUnit.setFechaCreacion(LocalDateTime.now());
		unidadRepository.saveAndFlush(destinationUnit);

		Disco disk = new Disco();
		disk.setClave("MOV-TEST-" + System.nanoTime());
		disk.setEstado("Operativo");
		disk.setActivo(true);
		disk.setTerminalNombre("Terminal origen");
		disk.setUnidadClave("UNIDAD-01");
		disk.setGrabador("DVR-01");
		disk.setRack("RACK-01");
		disk.setBahia("Bahía 1");
		disk = discoRepository.saveAndFlush(disk);
		Long diskId = disk.getId();

		String transfer = """
				{
				  "discoId": %d,
				  "tipo": "TRASLADO",
				  "terminal": "Terminal destino",
				  "unidad": "UNIDAD-02",
				  "dvr": "DVR-02",
				  "rack": "RACK-02",
				  "bahia": "Bahía 3",
				  "responsable": "Tecnico de turno",
				  "motivo": "Reubicación autorizada por mantenimiento",
				  "fecha": "%s"
				}
				""".formatted(diskId, LocalDate.now());

		mockMvc.perform(post("/api/movimientos")
					.contentType(MediaType.APPLICATION_JSON)
					.content(transfer))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipo").value("TRASLADO"))
				.andExpect(jsonPath("$.antes").value("UNIDAD-01 / Terminal origen / DVR-01 / RACK-01 / Bahía 1"))
				.andExpect(jsonPath("$.despues").value("UNIDAD-02 / Terminal destino / DVR-02 / RACK-02 / Bahía 3"));

		mockMvc.perform(get("/api/discos/{id}", diskId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.terminal").value("Terminal destino"))
				.andExpect(jsonPath("$.unidad").value("UNIDAD-02"))
				.andExpect(jsonPath("$.bahia").value("Bahía 3"))
				.andExpect(jsonPath("$.etapaCicloVida").value("Asignado"))
				.andExpect(jsonPath("$.fechaInicioEtapa").value(org.hamcrest.Matchers.nullValue()));

		String retirement = """
				{
				  "discoId": %d,
				  "tipo": "RETIRO",
				  "responsable": "Tecnico de turno",
				  "motivo": "Retiro preventivo aprobado por supervisor",
				  "fecha": "%s"
				}
				""".formatted(diskId, LocalDate.now());

		mockMvc.perform(post("/api/movimientos")
					.contentType(MediaType.APPLICATION_JSON)
					.content(retirement))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipo").value("RETIRO"));

		mockMvc.perform(get("/api/discos/{id}", diskId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("Retirado"))
				.andExpect(jsonPath("$.etapaCicloVida").value("Retirado"))
				.andExpect(jsonPath("$.fechaInicioEtapa").isNotEmpty())
				.andExpect(jsonPath("$.fechaRetiro").value(LocalDate.now().toString()));
		org.junit.jupiter.api.Assertions.assertFalse(discoRepository.findById(diskId).orElseThrow().isActivo());

		org.junit.jupiter.api.Assertions.assertEquals(2, movimientoRepository.findByDiscoIdOrderByFechaDesc(diskId).size());
		org.junit.jupiter.api.Assertions.assertEquals(3, eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(diskId)).size());
		org.junit.jupiter.api.Assertions.assertTrue(eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(diskId)).stream()
				.anyMatch(event -> "CICLO_VIDA_ACTUALIZADO".equals(event.getAccion())));
		org.junit.jupiter.api.Assertions.assertTrue(discoRepository.existsById(diskId));
	}
}