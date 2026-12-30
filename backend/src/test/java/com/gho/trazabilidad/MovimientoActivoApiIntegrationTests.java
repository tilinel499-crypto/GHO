package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.MovimientoActivo;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.MovimientoActivoRepository;
import mx.gho.trazabilidad.repository.RegionRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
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
	@Autowired
	private RegionRepository regionRepository;
	@Autowired
	private RolRepository rolRepository;
	@Autowired
	private UsuarioRepository usuarioRepository;

	@Test
	void transfersAndRetiresDiskWithoutDeletingHistory() throws Exception {
		Region region = createRegion("MOV-" + System.nanoTime());
		Terminal source = createTerminal("Terminal origen", region);
		Terminal destination = new Terminal();
		destination.setNombre("Terminal destino");
		destination.setEstado("Activa");
		destination.setActivo(true);
		destination.setRegion(region);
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
		disk.setTerminalActual(source);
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
				  "responsable": "usuario-falsificado",
				  "motivo": "Reubicación autorizada por mantenimiento",
				  "fecha": "2000-01-01"
				}
				""".formatted(diskId);

		mockMvc.perform(post("/api/movimientos")
					.header("X-Test-User", "authenticated-technician")
					.header("X-Test-Role", "Administrador")
					.contentType(MediaType.APPLICATION_JSON)
					.content(transfer))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipo").value("TRASLADO"))
				.andExpect(jsonPath("$.responsable").value("authenticated-technician"))
				.andExpect(jsonPath("$.fecha").value(LocalDate.now().toString()))
				.andExpect(jsonPath("$.unidadId").value(destinationUnit.getId()))
				.andExpect(jsonPath("$.unidadClave").value("UNIDAD-02"))
				.andExpect(jsonPath("$.antes").value("UNIDAD-01 / Terminal origen / DVR-01 / RACK-01 / Bahía 1"))
				.andExpect(jsonPath("$.despues").value("UNIDAD-02 / Terminal destino / DVR-02 / RACK-02 / Bahía 3"));

		mockMvc.perform(get("/api/discos/{id}", diskId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.terminal").value("Terminal destino"))
				.andExpect(jsonPath("$.terminalPropietaria").value("Terminal origen"))
				.andExpect(jsonPath("$.unidad").value("UNIDAD-02"))
				.andExpect(jsonPath("$.bahia").value("Bahía 3"))
				.andExpect(jsonPath("$.etapaCicloVida").value("Asignado"))
				.andExpect(jsonPath("$.fechaInicioEtapa").value(org.hamcrest.Matchers.nullValue()));

		String retirement = """
				{
				  "discoId": %d,
				  "tipo": "RETIRO",
				  "responsable": "usuario-falsificado",
				  "motivo": "Retiro preventivo aprobado por supervisor",
				  "ubicacionResguardo": "Almacen / Area de bajas / Estante 4",
				  "fecha": "2000-01-01"
				}
				""".formatted(diskId);

		mockMvc.perform(post("/api/movimientos")
					.header("X-Test-User", "authenticated-technician")
					.header("X-Test-Role", "Administrador")
					.contentType(MediaType.APPLICATION_JSON)
					.content("""
							{"discoId":%d,"tipo":"RETIRO","motivo":"Retiro preventivo aprobado por supervisor"}
							""".formatted(diskId)))
				.andExpect(status().isBadRequest());

		mockMvc.perform(post("/api/movimientos")
					.header("X-Test-User", "authenticated-technician")
					.header("X-Test-Role", "Administrador")
					.contentType(MediaType.APPLICATION_JSON)
					.content(retirement))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.tipo").value("RETIRO"))
				.andExpect(jsonPath("$.responsable").value("authenticated-technician"))
				.andExpect(jsonPath("$.unidadId").value(destinationUnit.getId()));

		mockMvc.perform(get("/api/discos/{id}", diskId))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("Retirado"))
				.andExpect(jsonPath("$.terminalPropietaria").value("Terminal origen"))
				.andExpect(jsonPath("$.etapaCicloVida").value("Retirado"))
				.andExpect(jsonPath("$.fechaInicioEtapa").isNotEmpty())
				.andExpect(jsonPath("$.fechaRetiro").value(LocalDate.now().toString()))
				.andExpect(jsonPath("$.ubicacionResguardo").value("Almacen / Area de bajas / Estante 4"));
		org.junit.jupiter.api.Assertions.assertFalse(discoRepository.findById(diskId).orElseThrow().isActivo());

		org.junit.jupiter.api.Assertions.assertEquals(2, movimientoRepository.findByDiscoIdOrderByFechaDesc(diskId).size());
		org.junit.jupiter.api.Assertions.assertEquals(3, eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(diskId)).size());
		org.junit.jupiter.api.Assertions.assertTrue(eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(diskId)).stream()
				.anyMatch(event -> "CICLO_VIDA_ACTUALIZADO".equals(event.getAccion())));
		org.junit.jupiter.api.Assertions.assertTrue(discoRepository.existsById(diskId));
	}

	@Test
	void interregionalTransferStaysPendingUntilDestinationCoordinatorAcceptsIt() throws Exception {
		Region sourceRegion = createRegion("SRC-" + System.nanoTime());
		Region destinationRegion = createRegion("DST-" + System.nanoTime());
		Terminal source = createTerminal("Terminal origen " + System.nanoTime(), sourceRegion);
		Terminal destination = createTerminal("Terminal destino " + System.nanoTime(), destinationRegion);

		Disco disk = new Disco();
		disk.setClave("MOV-CROSS-REGION-" + System.nanoTime());
		disk.setEstado("Operativo");
		disk.setActivo(true);
		disk.setTerminalActual(source);
		disk.setTerminalNombre(source.getNombre());
		disk.setBahia("Bahía 1");
		disk = discoRepository.saveAndFlush(disk);
		Long diskId = disk.getId();

		String directMove = """
				{"discoId":%d,"tipo":"TRASLADO","terminal":"%s","motivo":"Cambio de región autorizado"}
				""".formatted(diskId, destination.getNombre());
		mockMvc.perform(post("/api/movimientos")
						.header("X-Test-User", "transfer-requester")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content(directMove))
				.andExpect(status().isConflict());

		String request = """
				{"discoId":%d,"terminalDestinoId":%d,"motivo":"Traslado por reasignación de cobertura regional"}
				""".formatted(diskId, destination.getId());
		String created = mockMvc.perform(post("/api/movimientos/traslados")
						.header("X-Test-User", "transfer-requester")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content(request))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.estado").value("PENDIENTE"))
				.andExpect(jsonPath("$.regionOrigen").value(sourceRegion.getNombre()))
				.andExpect(jsonPath("$.regionDestino").value(destinationRegion.getNombre()))
				.andReturn().getResponse().getContentAsString();
		Long requestId = ((Number) com.jayway.jsonpath.JsonPath.read(created, "$.id")).longValue();
		org.junit.jupiter.api.Assertions.assertEquals(source.getId(),
				discoRepository.findById(diskId).orElseThrow().getTerminalActual().getId());

		mockMvc.perform(post("/api/movimientos/traslados")
						.header("X-Test-User", "transfer-requester")
						.header("X-Test-Role", "Administrador")
						.contentType(MediaType.APPLICATION_JSON)
						.content(request))
				.andExpect(status().isConflict());

		Usuario wrongCoordinator = createCoordinator("coord-origen-" + System.nanoTime(), source);
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
						"/api/movimientos/traslados/{id}/decision", requestId)
						.header("X-Test-User", wrongCoordinator.getUsername())
						.header("X-Test-Role", "Coordinador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"decision\":\"APROBAR\"}"))
				.andExpect(status().isForbidden());

		Usuario coordinator = createCoordinator("coord-destino-" + System.nanoTime(), destination);
		mockMvc.perform(get("/api/movimientos/traslados/terminales-destino")
						.header("X-Test-User", coordinator.getUsername())
						.header("X-Test-Role", "Coordinador"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$[?(@.id == " + destination.getId() + ")]").exists());
		mockMvc.perform(get("/api/movimientos/traslados")
						.header("X-Test-User", coordinator.getUsername())
						.header("X-Test-Role", "Coordinador"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(requestId));
		mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
						"/api/movimientos/traslados/{id}/decision", requestId)
						.header("X-Test-User", coordinator.getUsername())
						.header("X-Test-Role", "Coordinador")
						.contentType(MediaType.APPLICATION_JSON)
						.content("{\"decision\":\"APROBAR\"}"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.estado").value("APROBADA"))
				.andExpect(jsonPath("$.revisadoPor").value(coordinator.getUsername()))
				.andExpect(jsonPath("$.movimientoId").isNumber());

		org.junit.jupiter.api.Assertions.assertEquals(destination.getId(),
				discoRepository.findById(diskId).orElseThrow().getTerminalActual().getId());
		org.junit.jupiter.api.Assertions.assertEquals(1, movimientoRepository.findByDiscoIdOrderByFechaDesc(diskId).size());
	}

	@Test
	void chiefSeesOnlyTeamMovementsWithinAssignedTerminals() throws Exception {
		Region region = createRegion("MS" + System.nanoTime());
		Terminal assignedTerminal = createTerminal("Terminal jefe " + System.nanoTime(), region);
		Terminal otherTerminal = createTerminal("Terminal ajena " + System.nanoTime(), region);
		String suffix = Long.toString(System.nanoTime());

		Usuario chief = createUser("Jefe", "jefe-mov-" + suffix, assignedTerminal, null);
		chief.getTerminalesACargo().add(assignedTerminal);
		chief = usuarioRepository.saveAndFlush(chief);
		Usuario teamMember = createUser("Tecnico", "tecnico-mov-" + suffix, assignedTerminal, chief);
		Disco teamDisk = createDisk("MOV-TEAM-" + suffix, assignedTerminal);
		Disco unrelatedStaffDisk = createDisk("MOV-STAFF-" + suffix, assignedTerminal);
		Disco otherTerminalDisk = createDisk("MOV-OTHER-" + suffix, otherTerminal);
		createMovement(teamDisk, teamMember.getUsername());
		createMovement(unrelatedStaffDisk, "tecnico-ajeno-" + suffix);
		createMovement(otherTerminalDisk, teamMember.getUsername());

		mockMvc.perform(get("/api/movimientos")
						.header("X-Test-User", chief.getUsername())
						.header("X-Test-Role", "Jefe"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].discoClave").value(teamDisk.getClave()));
	}

	private Region createRegion(String code) {
		Region region = new Region();
		region.setCodigo(code);
		region.setNombre("Región " + code);
		region.setActiva(true);
		return regionRepository.saveAndFlush(region);
	}

	private Terminal createTerminal(String name, Region region) {
		Terminal terminal = new Terminal();
		terminal.setNombre(name);
		terminal.setEstado("Activa");
		terminal.setActivo(true);
		terminal.setRegion(region);
		terminal.setFechaCreacion(LocalDateTime.now());
		return terminalRepository.saveAndFlush(terminal);
	}

	private Usuario createCoordinator(String username, Terminal terminal) {
		Rol role = rolRepository.findByNombre("Coordinador").orElseGet(() -> {
			Rol coordinatorRole = new Rol();
			coordinatorRole.setNombre("Coordinador");
			coordinatorRole.setDescripcion("Coordinador de terminal");
			return rolRepository.saveAndFlush(coordinatorRole);
		});
		Usuario coordinator = new Usuario();
		coordinator.setNombre("Coordinador de pruebas");
		coordinator.setUsername(username);
		coordinator.setPassword("test-password");
		coordinator.setRol(role);
		coordinator.setTerminal(terminal);
		coordinator.setActivo(true);
		coordinator.setFechaCreacion(LocalDateTime.now());
		return usuarioRepository.saveAndFlush(coordinator);
	}

	private Usuario createUser(String roleName, String username, Terminal terminal, Usuario chief) {
		Rol role = rolRepository.findByNombre(roleName).orElseGet(() -> {
			Rol created = new Rol();
			created.setNombre(roleName);
			created.setDescripcion(roleName);
			return rolRepository.saveAndFlush(created);
		});
		Usuario user = new Usuario();
		user.setNombre(username);
		user.setUsername(username);
		user.setPassword("test-password");
		user.setRol(role);
		user.setTerminal(terminal);
		user.setJefe(chief);
		user.setActivo(true);
		user.setFechaCreacion(LocalDateTime.now());
		return usuarioRepository.saveAndFlush(user);
	}

	private Disco createDisk(String key, Terminal terminal) {
		Disco disk = new Disco();
		disk.setClave(key);
		disk.setEstado("Operativo");
		disk.setActivo(true);
		disk.setTerminalNombre(terminal.getNombre());
		disk.setTerminalActual(terminal);
		return discoRepository.saveAndFlush(disk);
	}

	private void createMovement(Disco disk, String responsible) {
		MovimientoActivo movement = new MovimientoActivo();
		movement.setDisco(disk);
		movement.setTipo("TRASLADO");
		movement.setAntes("Ubicación anterior");
		movement.setDespues("Ubicación actual");
		movement.setResponsable(responsible);
		movement.setMotivo("Movimiento de prueba");
		movement.setFecha(LocalDate.now());
		movimientoRepository.saveAndFlush(movement);
	}
}