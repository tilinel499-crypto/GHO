package com.gho.trazabilidad;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.Bandeja;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.RolRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalDefaultService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.test.web.servlet.MockMvc;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class OperacionDiariaTecnicaApiIntegrationTests {
    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UnidadRepository unidadRepository;

    @Autowired
    private DiscoRepository discoRepository;

    @Autowired
    private OperacionDiariaTecnicaRepository operationRepository;

    @Autowired
    private EventoOperativoRepository eventRepository;

    @Autowired
    private TerminalRepository terminalRepository;

    @Autowired
    private GrabadorRepository grabadorRepository;

    @Autowired
    private BandejaRepository bandejaRepository;

    @Autowired
    private AsignacionDiscoActualRepository assignmentRepository;

    @Autowired
    private UsuarioRepository usuarioRepository;

        @Autowired
        private TerminalDefaultService terminalDefaultService;

    @Autowired
    private RolRepository rolRepository;

    @Test
    void registersDiskSwapAndUpdatesAssignmentsAtomically() throws Exception {
        Unidad unit = createUnit("BUS-DAILY-" + System.nanoTime(), true);
        Disco diskDown = createDisk("DISK-DOWN-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-User", "tecnico-turno")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "placa": "ABC-123-A",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.unidadClave").value(unit.getClave()))
                .andExpect(jsonPath("$.discoBajaClave").value(diskDown.getClave()))
                .andExpect(jsonPath("$.discoSubeClave").value(diskUp.getClave()))
                .andExpect(jsonPath("$.posicionDisco").value("D1"))
                .andExpect(jsonPath("$.placa").value("ABC-123-A"))
                .andExpect(jsonPath("$.discoBajaVerificadoFisicamente").value(false))
                .andExpect(jsonPath("$.chofer").value("Chofer de prueba"))
                .andExpect(jsonPath("$.destino").value("Centro"))
                .andExpect(jsonPath("$.ubicacionResguardo").value("Almacen / Area A / Estante 1"))
                .andExpect(jsonPath("$.estadoDiscoBaja").value("Operativo"))
                .andExpect(jsonPath("$.estadoDiscoSube").value("Operativo"))
                .andExpect(jsonPath("$.responsable").value("tecnico-turno"))
                .andExpect(jsonPath("$.fecha").isNotEmpty());

        mockMvc.perform(get("/api/discos/{id}", diskDown.getId()).header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidad").value(org.hamcrest.Matchers.nullValue()))
                .andExpect(jsonPath("$.ubicacionResguardo").value("Almacen / Area A / Estante 1"));
        mockMvc.perform(get("/api/discos/{id}", diskUp.getId()).header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidad").value(unit.getClave()))
                .andExpect(jsonPath("$.ubicacionResguardo").value(org.hamcrest.Matchers.nullValue()));

        mockMvc.perform(get("/api/operaciones-diarias").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("REEMPLAZO_POR_FALLA")))
                .andExpect(jsonPath("$[0].posicionDisco").value("D1"))
                .andExpect(jsonPath("$[0].placa").value("ABC-123-A"))
                .andExpect(jsonPath("$[0].chofer").value("Chofer de prueba"))
                .andExpect(jsonPath("$[0].destino").value("Centro"))
                .andExpect(jsonPath("$[0].ubicacionResguardo").value("Almacen / Area A / Estante 1"));
        org.junit.jupiter.api.Assertions.assertEquals("Chofer de prueba",
                unidadRepository.findById(unit.getId()).orElseThrow().getOperadorActual());
        mockMvc.perform(get("/api/unidades").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("\"operador\":\"Chofer de prueba\"")));
        org.junit.jupiter.api.Assertions.assertEquals(1, operationRepository.count());
        org.junit.jupiter.api.Assertions.assertEquals(1, eventRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", diskDown.getId().toString()).size());
        org.junit.jupiter.api.Assertions.assertEquals(1, eventRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", diskUp.getId().toString()).size());
    }

    @Test
    void chiefSeesOnlyDailyOperationsMadeByTheirTeam() throws Exception {
        Terminal terminal = terminalDefaultService.requireDefaultTerminal();
        Usuario chief = createChief("jefe-daily-" + UUID.randomUUID(), terminal);
        Usuario teamMember = createTechnician("tech-team-daily-" + UUID.randomUUID(), terminal);
        teamMember.setJefe(chief);
        usuarioRepository.saveAndFlush(teamMember);
        Usuario otherTechnician = createTechnician("tech-other-daily-" + UUID.randomUUID(), terminal);

        createDailyOperation(teamMember.getUsername(), "TEAM-" + UUID.randomUUID());
        createDailyOperation(otherTechnician.getUsername(), "OTHER-" + UUID.randomUUID());

        mockMvc.perform(get("/api/operaciones-diarias")
                        .header("X-Test-Role", "Jefe")
                        .header("X-Test-User", chief.getUsername()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", org.hamcrest.Matchers.hasSize(1)))
                .andExpect(jsonPath("$[0].responsable").value(teamMember.getUsername()));
    }

    @Test
    void rejectsSameDiskAndRequiresDetailForOtherObservation() throws Exception {
        Unidad unit = createUnit("BUS-INVALID-" + System.nanoTime(), true);
        Disco disk = createDisk("DISK-INVALID-" + System.nanoTime(), unit);
        Disco available = createDisk("DISK-AVAILABLE-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"unidadId":%d,"discoBajaId":%d,"discoSubeId":%d,"posicionDisco":"D1","chofer":"Chofer","destino":"Centro","ubicacionResguardo":"Almacen / Area A / Estante 1","observacion":"INSTALACION_NORMAL"}
                                """.formatted(unit.getId(), disk.getId(), disk.getId())))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"unidadId":%d,"discoBajaId":%d,"discoSubeId":%d,"posicionDisco":"D1","chofer":"Chofer","destino":"Centro","ubicacionResguardo":"Almacen / Area A / Estante 1","observacion":"OTRA"}
                                """.formatted(unit.getId(), disk.getId(), available.getId())))
                .andExpect(status().isBadRequest());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
        org.junit.jupiter.api.Assertions.assertEquals(unit.getClave(),
                discoRepository.findById(disk.getId()).orElseThrow().getUnidadClave());
    }

    @Test
    void requiresAStorageLocationWhenRemovingADisk() throws Exception {
        Unidad unit = createUnit("BUS-NO-STORAGE-" + System.nanoTime(), true);
        Disco diskDown = createDisk("DISK-NO-STORAGE-DOWN-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-NO-STORAGE-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer",
                                  "destino": "Centro",
                                  "observacion": "INSTALACION_NORMAL"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isBadRequest());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
        org.junit.jupiter.api.Assertions.assertEquals(unit.getId(),
                discoRepository.findById(diskDown.getId()).orElseThrow().getUnidadActual().getId());
    }

    @Test
    void exposesOnlyActiveUnitsForTheBusSelector() throws Exception {
        Unidad active = createUnit("BUS-ACTIVE-" + System.nanoTime(), true);
        Unidad inactive = createUnit("BUS-INACTIVE-" + System.nanoTime(), false);

        mockMvc.perform(get("/api/unidades").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(active.getClave())))
                .andExpect(content().string(org.hamcrest.Matchers.not(containsString(inactive.getClave()))));
    }

    @Test
    void createsRealUnitFromCaptureAndKeepsItOwnedByTheTechniciansTerminal() throws Exception {
        Terminal terminal = createTerminal();
        Usuario technician = createTechnician("tech-quick-unit-" + UUID.randomUUID(), terminal);
        String key = "S-02";

        mockMvc.perform(post("/api/unidades/captura")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clave\":\"s-02\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.clave").value(key))
                .andExpect(jsonPath("$.nombre").value("Autobús " + key))
                .andExpect(jsonPath("$.terminalNombre").value(terminal.getNombre()));

        Unidad unit = unidadRepository.findByClave(key).orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(terminal.getId(), unit.getTerminal().getId());
        mockMvc.perform(post("/api/unidades/captura")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clave\":\"S-02\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(unit.getId()));
    }

    @Test
    void createsAdminCapturedUnitInDefaultAtlacomulcoTerminal() throws Exception {
        String key = "BUS-ATL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(java.util.Locale.ROOT);

        mockMvc.perform(post("/api/unidades/captura")
                        .header("X-Test-Role", "Administrador")
                        .header("X-Test-User", "admin-default-terminal")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"clave\":\"" + key + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.terminalNombre").value("Atlacomulco"));

        Terminal terminal = terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc("Atlacomulco").orElseThrow();
        Unidad unit = unidadRepository.findByClave(key).orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(terminal.getId(), unit.getTerminal().getId());
    }

    @Test
    void quickDiskRegistrationDefaultsNewDiskToAtlacomulcoWithoutChangingExistingDisks() throws Exception {
        Disco existing = createDisk("DISK-EXISTING-" + System.nanoTime(), null);
        String label = "QR-" + UUID.randomUUID();

        mockMvc.perform(post("/api/discos/registro-rapido")
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "supervisor-default-terminal")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"identificador\":\"" + label
                                + "\",\"marca\":\"Marca\",\"modelo\":\"Modelo\",\"numeroSerie\":\"" + label
                                + "\",\"terminal\":\"\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.resultado").value("CREADO"))
                .andExpect(jsonPath("$.disco.terminal").value("Atlacomulco"))
                .andExpect(jsonPath("$.disco.terminalPropietaria").value("Atlacomulco"))
                .andExpect(jsonPath("$.disco.etapaCicloVida").value("Disponible"));

        Terminal terminal = terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc("Atlacomulco").orElseThrow();
        Disco created = discoRepository.findByNumeroSerieIgnoreCase(label).orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(terminal.getId(), created.getTerminalActual().getId());
        org.junit.jupiter.api.Assertions.assertEquals("Atlacomulco", created.getTerminalNombre());
        Disco unchanged = discoRepository.findById(existing.getId()).orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(terminal.getId(), unchanged.getTerminalActual().getId());
        org.junit.jupiter.api.Assertions.assertEquals("Atlacomulco", unchanged.getTerminalNombre());
    }

    @Test
    void rejectsUsingADiskAssignedToAnotherBusAsTheIncomingDisk() throws Exception {
        Unidad targetUnit = createUnit("BUS-TARGET-" + System.nanoTime(), true);
        Unidad otherUnit = createUnit("BUS-OTHER-" + System.nanoTime(), true);
        Disco diskDown = createDisk("DISK-TARGET-" + System.nanoTime(), targetUnit);
        Disco diskAlreadyAssigned = createDisk("DISK-OTHER-" + System.nanoTime(), otherUnit);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"unidadId":%d,"discoBajaId":%d,"discoSubeId":%d,"posicionDisco":"D1","chofer":"Chofer","destino":"Centro","ubicacionResguardo":"Almacen / Area A / Estante 1","observacion":"MANTENIMIENTO_PREVENTIVO"}
                                """.formatted(targetUnit.getId(), diskDown.getId(), diskAlreadyAssigned.getId())))
                .andExpect(status().isConflict());
        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void registersAnUnassignedDiskRemovedFromTheSelectedBusAfterPhysicalVerification() throws Exception {
        Unidad unit = createUnit("BUS-PHYSICAL-" + System.nanoTime(), true);
        Usuario technician = createTechnician("tech-physical-" + UUID.randomUUID(),
                terminalDefaultService.requireDefaultTerminal());
        Disco diskDown = createDisk("DISK-PHYSICAL-DOWN-" + System.nanoTime(), null);
        Disco diskUp = createDisk("DISK-PHYSICAL-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D2",
                                  "placa": "XYZ-987-B",
                                  "confirmacionFisicaDiscoBaja": true,
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.placa").value("XYZ-987-B"))
                .andExpect(jsonPath("$.discoBajaVerificadoFisicamente").value(true))
                .andExpect(jsonPath("$.discoBajaId").value(diskDown.getId()));

        org.junit.jupiter.api.Assertions.assertNull(
                discoRepository.findById(diskDown.getId()).orElseThrow().getUnidadActual());
        org.junit.jupiter.api.Assertions.assertEquals(unit.getId(),
                discoRepository.findById(diskUp.getId()).orElseThrow().getUnidadActual().getId());
        org.junit.jupiter.api.Assertions.assertTrue(eventRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", diskDown.getId().toString()).get(0)
                .getNota().contains("verificación física de serie confirmada"));
    }

    @Test
    void rejectsUnassignedDiskRemovalWithoutPhysicalVerification() throws Exception {
        Unidad unit = createUnit("BUS-NO-PHYSICAL-" + System.nanoTime(), true);
        Disco diskDown = createDisk("DISK-NO-PHYSICAL-DOWN-" + System.nanoTime(), null);
        Disco diskUp = createDisk("DISK-NO-PHYSICAL-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .header("X-Test-User", "tecnico-turno")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void rejectsPhysicalDiskRemovalFromAnotherUnitOrTerminal() throws Exception {
        Unidad unit = createUnit("BUS-PHYSICAL-OWNED-" + System.nanoTime(), true);
        Unidad otherUnit = createUnit("BUS-PHYSICAL-OTHER-" + System.nanoTime(), true);
        Disco diskAssignedElsewhere = createDisk("DISK-PHYSICAL-OTHER-" + System.nanoTime(), otherUnit);
        Disco availableDisk = createDisk("DISK-PHYSICAL-AVAILABLE-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "confirmacionFisicaDiscoBaja": true,
                                  "chofer": "Chofer",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL"
                                }
                                """.formatted(unit.getId(), diskAssignedElsewhere.getId(), availableDisk.getId())))
                .andExpect(status().isConflict());

        Terminal otherTerminal = createTerminal();
        Disco diskFromOtherTerminal = createDisk("DISK-PHYSICAL-TERMINAL-" + System.nanoTime(), null);
        diskFromOtherTerminal.setTerminalActual(otherTerminal);
        diskFromOtherTerminal.setTerminalNombre(otherTerminal.getNombre());
        diskFromOtherTerminal = discoRepository.saveAndFlush(diskFromOtherTerminal);
        Disco secondAvailableDisk = createDisk("DISK-PHYSICAL-AVAILABLE-2-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "confirmacionFisicaDiscoBaja": true,
                                  "chofer": "Chofer",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL"
                                }
                                """.formatted(unit.getId(), diskFromOtherTerminal.getId(), secondAvailableDisk.getId())))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void registersTrayMovementAndUpdatesCurrentTrayAssignment() throws Exception {
        Unidad unit = createUnit("BUS-TRAY-" + System.nanoTime(), true);
        Bandeja tray = createTray(unit);
        Disco diskDown = createDisk("DISK-TRAY-DOWN-" + System.nanoTime(), unit);
        diskDown.setGrabadorActual(tray.getGrabador());
        diskDown.setBahia(tray.getPosicion());
        diskDown = discoRepository.saveAndFlush(diskDown);
        Disco diskUp = createDisk("DISK-TRAY-UP-" + System.nanoTime(), null);

        AsignacionDiscoActual assignment = new AsignacionDiscoActual();
        assignment.setBandeja(tray);
        assignment.setDisco(diskDown);
        assignment.setFechaAsignacion(LocalDateTime.now().minusDays(1));
        assignment = assignmentRepository.saveAndFlush(assignment);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-User", "tecnico-turno")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA",
                                  "bandejaCodigoQr": "%s"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId(), tray.getCodigoQr())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bandejaCodigoQr").value(tray.getCodigoQr()))
                .andExpect(jsonPath("$.bandejaPosicion").value(tray.getPosicion()));

        org.junit.jupiter.api.Assertions.assertEquals(diskUp.getId(),
                assignmentRepository.findById(assignment.getId()).orElseThrow().getDisco().getId());
        org.junit.jupiter.api.Assertions.assertNull(discoRepository.findById(diskDown.getId()).orElseThrow().getGrabadorActual());
        org.junit.jupiter.api.Assertions.assertNull(discoRepository.findById(diskDown.getId()).orElseThrow().getGrabador());
        org.junit.jupiter.api.Assertions.assertEquals(tray.getGrabador().getId(),
                discoRepository.findById(diskUp.getId()).orElseThrow().getGrabadorActual().getId());
        org.junit.jupiter.api.Assertions.assertEquals(
                String.join(" ", tray.getGrabador().getTipo(), tray.getGrabador().getMarca(), tray.getGrabador().getModelo()),
                discoRepository.findById(diskUp.getId()).orElseThrow().getGrabador());
        org.junit.jupiter.api.Assertions.assertEquals(tray.getPosicion(),
                discoRepository.findById(diskUp.getId()).orElseThrow().getBahia());

        mockMvc.perform(get("/api/bandejas").param("grabadorId", tray.getGrabador().getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].discoId").value(diskUp.getId()));
        mockMvc.perform(get("/api/operaciones-diarias").header("X-Test-Role", "Supervisor"))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString(tray.getCodigoQr())));
    }

    @Test
    void requiresTrayQrAndPhysicalVerificationForUnassignedTrayDisks() throws Exception {
        Unidad unit = createUnit("BUS-TRAY-REQUIRED-" + System.nanoTime(), true);
        Bandeja tray = createTray(unit);
        Disco diskDown = createDisk("DISK-TRAY-REQUIRED-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-TRAY-AVAILABLE-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"unidadId":%d,"discoBajaId":%d,"discoSubeId":%d,"posicionDisco":"D1","chofer":"Chofer","destino":"Centro","ubicacionResguardo":"Almacen / Area A / Estante 1","observacion":"INSTALACION_NORMAL"}
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL",
                                  "bandejaCodigoQr": "%s"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId(), tray.getCodigoQr())))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void registersAnUnreconciledTraySwapInlineAfterPhysicalVerification() throws Exception {
        Unidad unit = createUnit("BUS-TRAY-PHYSICAL-" + System.nanoTime(), true);
        Usuario technician = createTechnician("tech-tray-physical-" + UUID.randomUUID(),
                terminalDefaultService.requireDefaultTerminal());
        Bandeja tray = createTray(unit);
        Disco diskDown = createDisk("DISK-TRAY-PHYSICAL-DOWN-" + System.nanoTime(), null);
        Disco diskUp = createDisk("DISK-TRAY-PHYSICAL-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "confirmacionFisicaDiscoBaja": true,
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA",
                                  "bandejaCodigoQr": "%s"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId(), tray.getCodigoQr())))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.bandejaCodigoQr").value(tray.getCodigoQr()))
                .andExpect(jsonPath("$.discoBajaVerificadoFisicamente").value(true));

        org.junit.jupiter.api.Assertions.assertEquals(diskUp.getId(),
                assignmentRepository.findByBandejaId(tray.getId()).orElseThrow().getDisco().getId());
        org.junit.jupiter.api.Assertions.assertNull(
                discoRepository.findById(diskDown.getId()).orElseThrow().getUnidadActual());
    }

    @Test
    void rejectsStaleDiskWhenItDoesNotMatchTheTrayAssignment() throws Exception {
        Unidad unit = createUnit("BUS-TRAY-STALE-" + System.nanoTime(), true);
        Bandeja tray = createTray(unit);
        Disco actualDisk = createDisk("DISK-TRAY-ACTUAL-" + System.nanoTime(), unit);
        Disco staleDisk = createDisk("DISK-TRAY-STALE-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-TRAY-STALE-UP-" + System.nanoTime(), null);
        AsignacionDiscoActual assignment = new AsignacionDiscoActual();
        assignment.setBandeja(tray);
        assignment.setDisco(actualDisk);
        assignment.setFechaAsignacion(LocalDateTime.now());
        assignmentRepository.saveAndFlush(assignment);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Supervisor")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL",
                                  "bandejaCodigoQr": "%s"
                                }
                                """.formatted(unit.getId(), staleDisk.getId(), diskUp.getId(), tray.getCodigoQr())))
                .andExpect(status().isConflict());

        org.junit.jupiter.api.Assertions.assertEquals(actualDisk.getId(),
                assignmentRepository.findByBandejaId(tray.getId()).orElseThrow().getDisco().getId());
        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void technicianCannotSwapAUnitOwnedByAnotherTerminal() throws Exception {
        Terminal assignedTerminal = createTerminal();
        Terminal unitTerminal = createTerminal();
        Usuario technician = createTechnician("tech-unit-" + UUID.randomUUID(), assignedTerminal);
        Unidad unit = createUnit("BUS-FOREIGN-" + System.nanoTime(), true);
        unit.setTerminal(unitTerminal);
        unit = unidadRepository.saveAndFlush(unit);
        Disco diskDown = createDisk("DISK-FOREIGN-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-STOCK-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isForbidden());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
        org.junit.jupiter.api.Assertions.assertEquals(unit.getId(),
                discoRepository.findById(diskDown.getId()).orElseThrow().getUnidadActual().getId());
    }

    @Test
    void technicianCannotClaimAStockDiskFromAnotherTerminal() throws Exception {
        Terminal terminal = createTerminal();
        Terminal otherTerminal = createTerminal();
        Usuario technician = createTechnician("tech-disk-" + UUID.randomUUID(), terminal);
        Unidad unit = createUnit("BUS-OWNED-" + System.nanoTime(), true);
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);
        Disco diskDown = createDisk("DISK-OWNED-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-OTHER-TERMINAL-" + System.nanoTime(), null);
        diskUp.setTerminalActual(otherTerminal);
        diskUp.setTerminalNombre(otherTerminal.getNombre());
        diskUp = discoRepository.saveAndFlush(diskUp);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D2",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isForbidden());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
        org.junit.jupiter.api.Assertions.assertEquals(otherTerminal.getId(),
                discoRepository.findById(diskUp.getId()).orElseThrow().getTerminalActual().getId());
    }

    @Test
    void technicianCannotClaimAStockDiskWithoutTerminalOwnership() throws Exception {
        Terminal terminal = createTerminal();
        Usuario technician = createTechnician("tech-unowned-" + UUID.randomUUID(), terminal);
        Unidad unit = createUnit("BUS-UNOWNED-" + System.nanoTime(), true);
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);
        Disco diskDown = createDisk("DISK-UNOWNED-DOWN-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-UNOWNED-UP-" + System.nanoTime(), null);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", technician.getUsername())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isForbidden());

        org.junit.jupiter.api.Assertions.assertEquals(0, operationRepository.count());
    }

    @Test
    void supervisorCanTransferADiskAcrossTerminalsAndTransferIsAudited() throws Exception {
        Terminal sourceTerminal = createTerminal();
        Terminal destinationTerminal = createTerminal();
        Unidad unit = createUnit("BUS-TRANSFER-" + System.nanoTime(), true);
        unit.setTerminal(destinationTerminal);
        unit = unidadRepository.saveAndFlush(unit);
        Disco diskDown = createDisk("DISK-TRANSFER-DOWN-" + System.nanoTime(), unit);
        Disco diskUp = createDisk("DISK-TRANSFER-UP-" + System.nanoTime(), null);
        diskUp.setTerminalActual(sourceTerminal);
        diskUp.setTerminalNombre(sourceTerminal.getNombre());
        diskUp = discoRepository.saveAndFlush(diskUp);

        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Administrador")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "REEMPLAZO_POR_FALLA"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isCreated());

        org.junit.jupiter.api.Assertions.assertEquals(destinationTerminal.getId(),
                discoRepository.findById(diskUp.getId()).orElseThrow().getTerminalActual().getId());
        org.junit.jupiter.api.Assertions.assertTrue(eventRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", diskUp.getId().toString()).stream()
                .anyMatch(event -> event.getNota().contains(sourceTerminal.getNombre())
                        && event.getNota().contains(destinationTerminal.getNombre())));
    }

    @Test
    void administratorCanAssignTechnicianTerminalAndAssignmentIsAudited() throws Exception {
        Terminal firstTerminal = createTerminal();
        Terminal secondTerminal = createTerminal();
        String username = "tech-admin-" + UUID.randomUUID();
        String administratorUsername = "admin-user-" + UUID.randomUUID();
        ensureTechnicianRole();
        Usuario administrator = new Usuario();
        administrator.setNombre("Administración de prueba");
        administrator.setUsername(administratorUsername);
        administrator.setPassword("test-password");
        administrator.setRol(rolRepository.findByNombre("Administrador").orElseGet(() -> {
            Rol role = new Rol();
            role.setNombre("Administrador");
            role.setDescripcion("Administración");
            return rolRepository.saveAndFlush(role);
        }));
        administrator.setActivo(true);
        administrator.setFechaCreacion(LocalDateTime.now());
        usuarioRepository.saveAndFlush(administrator);

        mockMvc.perform(post("/api/usuarios")
                        .header("X-Test-Role", "Administrador")
                        .header("X-Test-User", administratorUsername)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "nombre": "Técnico de prueba",
                                  "username": "%s",
                                  "password": "contraseña-temporal-123",
                                  "rol": "Tecnico",
                                  "terminalId": %d
                                }
                                """.formatted(username, firstTerminal.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.terminalId").value(firstTerminal.getId()))
                .andExpect(jsonPath("$.terminalNombre").value(firstTerminal.getNombre()));

        Usuario technician = usuarioRepository.findByUsername(username).orElseThrow();
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch(
                                "/api/usuarios/{id}/terminal", technician.getId())
                        .header("X-Test-Role", "Administrador")
                                        .header("X-Test-User", administratorUsername)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"terminalId": %d}
                                """.formatted(secondTerminal.getId())))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.terminalId").value(secondTerminal.getId()));

        org.junit.jupiter.api.Assertions.assertTrue(eventRepository
                .findByEntidadTipoAndEntidadIdOrderByFechaDesc("USUARIO", technician.getId().toString()).stream()
                .anyMatch(event -> firstTerminal.getNombre().equals(event.getValorAnterior())
                        && secondTerminal.getNombre().equals(event.getValorNuevo())));
    }

    private Unidad createUnit(String key, boolean active) {
        Unidad unit = new Unidad();
        unit.setClave(key);
        unit.setNombre("Autobús de prueba");
        unit.setEstado(active ? "Activa" : "Inactiva");
        unit.setActivo(active);
        unit.setFechaCreacion(LocalDateTime.now());
        unit.setTerminal(terminalDefaultService.requireDefaultTerminal());
        return unidadRepository.saveAndFlush(unit);
    }

    private Terminal createTerminal() {
        String suffix = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Terminal terminal = new Terminal();
        terminal.setNombre("Terminal " + suffix);
        terminal.setCodigo("T" + suffix);
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(LocalDateTime.now());
        return terminalRepository.saveAndFlush(terminal);
    }

    private Usuario createTechnician(String username, Terminal terminal) {
        Usuario user = new Usuario();
        user.setNombre("Técnico de prueba");
        user.setUsername(username);
        user.setPassword("test-password");
        user.setRol(ensureTechnicianRole());
        user.setTerminal(terminal);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        return usuarioRepository.saveAndFlush(user);
    }

    private Usuario createChief(String username, Terminal terminal) {
        Rol role = rolRepository.findByNombre("Jefe").orElseGet(() -> {
            Rol created = new Rol();
            created.setNombre("Jefe");
            created.setDescripcion("Jefatura de terminal");
            return rolRepository.saveAndFlush(created);
        });
        Usuario user = new Usuario();
        user.setNombre(username);
        user.setUsername(username);
        user.setPassword("test-password");
        user.setRol(role);
        user.setTerminal(terminal);
        user.getTerminalesACargo().add(terminal);
        user.setActivo(true);
        user.setFechaCreacion(LocalDateTime.now());
        return usuarioRepository.saveAndFlush(user);
    }

    private void createDailyOperation(String username, String key) throws Exception {
        Unidad unit = createUnit("BUS-" + key, true);
        Disco diskDown = createDisk("DISK-DOWN-" + key, unit);
        Disco diskUp = createDisk("DISK-UP-" + key, null);
        mockMvc.perform(post("/api/operaciones-diarias")
                        .header("X-Test-Role", "Tecnico")
                        .header("X-Test-User", username)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "unidadId": %d,
                                  "discoBajaId": %d,
                                  "discoSubeId": %d,
                                  "posicionDisco": "D1",
                                  "chofer": "Chofer de prueba",
                                  "destino": "Centro",
                                  "ubicacionResguardo": "Almacen / Area A / Estante 1",
                                  "observacion": "INSTALACION_NORMAL"
                                }
                                """.formatted(unit.getId(), diskDown.getId(), diskUp.getId())))
                .andExpect(status().isCreated());
    }

    private Rol ensureTechnicianRole() {
        return rolRepository.findByNombre("Tecnico").orElseGet(() -> {
            Rol role = new Rol();
            role.setNombre("Tecnico");
            role.setDescripcion("Personal técnico");
            return rolRepository.saveAndFlush(role);
        });
    }

    private Disco createDisk(String key, Unidad unit) {
        Disco disk = new Disco();
        disk.setClave(key);
        disk.setEstado("Operativo");
        disk.setActivo(true);
        if (unit != null) {
            disk.setUnidadActual(unit);
            disk.setUnidadClave(unit.getClave());
                        disk.setTerminalActual(unit.getTerminal());
                        disk.setTerminalNombre(unit.getTerminal() == null ? null : unit.getTerminal().getNombre());
                } else {
                        disk.setTerminalActual(terminalDefaultService.requireDefaultTerminal());
                        disk.setTerminalNombre(terminalDefaultService.requireDefaultTerminal().getNombre());
        }
        return discoRepository.saveAndFlush(disk);
    }

    private Bandeja createTray(Unidad unit) {
        String suffix = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Terminal terminal = terminalDefaultService.requireDefaultTerminal();
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);

        Grabador recorder = new Grabador();
        recorder.setTipo("DVR");
        recorder.setMarca("Marca prueba");
        recorder.setModelo("Modelo " + suffix);
        recorder.setTerminal(terminal);
        recorder.setUnidad(unit);
        recorder.setCapacidadMaxima(8);
        recorder = grabadorRepository.saveAndFlush(recorder);

        Bandeja tray = new Bandeja();
        tray.setGrabador(recorder);
        tray.setPosicion("D01");
        tray.setCodigoQr("T" + suffix + "-" + unit.getClave() + "-D01");
        tray.setActiva(true);
        tray.setFechaCreacion(LocalDateTime.now());
        return bandejaRepository.saveAndFlush(tray);
    }
}
