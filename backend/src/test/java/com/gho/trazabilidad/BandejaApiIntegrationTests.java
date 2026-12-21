package com.gho.trazabilidad;

import mx.gho.trazabilidad.dto.request.BandejaRequest;
import mx.gho.trazabilidad.dto.request.UnidadUpdateRequest;
import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.Bandeja;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.BandejaService;
import mx.gho.trazabilidad.service.GrabadorService;
import mx.gho.trazabilidad.service.TerminalService;
import mx.gho.trazabilidad.service.UnidadAdministracionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class BandejaApiIntegrationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private TerminalRepository terminalRepository;

    @Autowired
    private UnidadRepository unidadRepository;

    @Autowired
    private DiscoRepository discoRepository;

    @Autowired
    private BandejaRepository bandejaRepository;

    @Autowired
    private AsignacionDiscoActualRepository asignacionRepository;

    @Autowired
    private EventoOperativoRepository eventoRepository;

    @Autowired
    private GrabadorService grabadorService;

    @Autowired
    private BandejaService bandejaService;

    @Autowired
    private TerminalService terminalService;

    @Autowired
    private UnidadAdministracionService unidadAdministracionService;

    @Test
    void createsTrayWithStableCodeAndReturnsCurrentAssignment() throws Exception {
        Fixture fixture = createFixture();
        String request = """
                {"grabadorId":%d,"posicion":"D03"}
                """.formatted(fixture.grabador().getId());

        String response = mockMvc.perform(post("/api/bandejas")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.codigoQr").value(
                        fixture.terminalCodigo() + "-" + fixture.unidad().getClave() + "-D03"))
                .andReturn()
                .getResponse()
                .getContentAsString();
        long trayId = Long.parseLong(com.jayway.jsonpath.JsonPath.read(response, "$.id").toString());

        Disco disk = new Disco();
        disk.setClave("TRAY-" + UUID.randomUUID());
        disk.setEstado("Nuevo");
        disk = discoRepository.saveAndFlush(disk);

        AsignacionDiscoActual assignment = new AsignacionDiscoActual();
        assignment.setBandeja(bandejaRepository.findById(trayId).orElseThrow());
        assignment.setDisco(disk);
        assignment.setFechaAsignacion(LocalDateTime.now());
        asignacionRepository.saveAndFlush(assignment);

        mockMvc.perform(get("/api/bandejas").param("grabadorId", fixture.grabador().getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].codigoQr").value(
                        fixture.terminalCodigo() + "-" + fixture.unidad().getClave() + "-D03"))
                .andExpect(jsonPath("$[0].discoClave").value(disk.getClave()));

        mockMvc.perform(get("/api/bandejas/{id}", trayId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unidad").value(fixture.unidad().getClave()))
                .andExpect(jsonPath("$.discoClave").value(disk.getClave()));
    }

    @Test
    void preventsTwoRecordersFromOwningOneUnit() {
        Fixture fixture = createFixture();
        Grabador duplicate = new Grabador();
        duplicate.setTipo("DVR");
        duplicate.setMarca("Marca prueba");
        duplicate.setModelo("Modelo prueba");
        duplicate.setTerminal(fixture.terminal());
        duplicate.setUnidad(fixture.unidad());
        duplicate.setCapacidadMaxima(8);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> grabadorService.save(duplicate));

        assertEquals(409, exception.getStatusCode().value());
    }

    @Test
    void rejectsChangingTerminalCodeAfterTrayCreation() {
        Fixture fixture = createFixture();
        bandejaService.create(new BandejaRequest(fixture.grabador().getId(), "D01"), "test", true);

        Terminal update = new Terminal();
        update.setNombre(fixture.terminal().getNombre());
        update.setCodigo("NUEVO");
        update.setEstado(fixture.terminal().getEstado());
        update.setActivo(true);

        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> terminalService.update(fixture.terminal().getId(), update));

        assertEquals(409, exception.getStatusCode().value());
    }

    @Test
    void preventsMovingAUnitAwayFromItsRecorderTerminal() {
        Fixture fixture = createFixture();
        Terminal otherTerminal = new Terminal();
        otherTerminal.setNombre("Otro terminal " + UUID.randomUUID());
        otherTerminal.setCodigo("N" + UUID.randomUUID().toString().substring(0, 7).toUpperCase());
        otherTerminal.setEstado("Activa");
        otherTerminal.setActivo(true);
        otherTerminal.setFechaCreacion(LocalDateTime.now());
        otherTerminal = terminalRepository.saveAndFlush(otherTerminal);

        UnidadUpdateRequest request = new UnidadUpdateRequest(
                fixture.unidad().getNombre(),
                otherTerminal.getId(),
                true,
                "Cambio de terminal de prueba");
        ResponseStatusException exception = assertThrows(
                ResponseStatusException.class,
                () -> unidadAdministracionService.update(fixture.unidad().getId(), request, "test", true));

        assertEquals(409, exception.getStatusCode().value());
    }

    @Test
    void preventsAssigningOneDiskToTwoTrays() {
        Fixture fixture = createFixture();
        Bandeja first = saveTray(fixture.grabador(), "D01");
        Bandeja second = saveTray(fixture.grabador(), "D02");

        Disco disk = new Disco();
        disk.setClave("ASSIGN-" + UUID.randomUUID());
        disk.setEstado("Nuevo");
        disk = discoRepository.saveAndFlush(disk);

        AsignacionDiscoActual firstAssignment = new AsignacionDiscoActual();
        firstAssignment.setBandeja(first);
        firstAssignment.setDisco(disk);
        firstAssignment.setFechaAsignacion(LocalDateTime.now());
        asignacionRepository.saveAndFlush(firstAssignment);

        AsignacionDiscoActual duplicateAssignment = new AsignacionDiscoActual();
        duplicateAssignment.setBandeja(second);
        duplicateAssignment.setDisco(disk);
        duplicateAssignment.setFechaAsignacion(LocalDateTime.now());

        assertThrows(DataIntegrityViolationException.class,
                () -> asignacionRepository.saveAndFlush(duplicateAssignment));
    }

    @Test
    void reconcilesAnEmptyTrayOnlyAfterPhysicalConfirmationAndAuditsTheChange() throws Exception {
        Fixture fixture = createFixture();
        Bandeja tray = saveTray(fixture.grabador(), "D01");
        Disco disk = new Disco();
        disk.setClave("RECON-" + UUID.randomUUID());
        disk.setEstado("Operativo");
        disk.setUnidadActual(fixture.unidad());
        disk.setUnidadClave(fixture.unidad().getClave());
        disk = discoRepository.saveAndFlush(disk);

        String request = """
                {"discoId":%d,"motivo":"Conciliación inicial del inventario físico","confirmacionFisica":true}
                """.formatted(disk.getId());

        mockMvc.perform(post("/api/bandejas/{id}/conciliar", tray.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "supervisor-turno")
                        .header("X-Test-Terminal", fixture.terminal().getNombre())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.discoId").value(disk.getId()))
                .andExpect(jsonPath("$.discoClave").value(disk.getClave()));

        AsignacionDiscoActual assignment = asignacionRepository.findByBandejaId(tray.getId()).orElseThrow();
        assertEquals(disk.getId(), assignment.getDisco().getId());
        Disco savedDisk = discoRepository.findById(disk.getId()).orElseThrow();
        assertEquals(fixture.unidad().getId(), savedDisk.getUnidadActual().getId());
        assertEquals(fixture.grabador().getId(), savedDisk.getGrabadorActual().getId());
        assertEquals("D01", savedDisk.getBahia());
        assertEquals(2, eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
                "BANDEJA", String.valueOf(tray.getId())).size()
                + eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
                        "DISCO", String.valueOf(disk.getId())).size());
    }

    @Test
    void rejectsUnverifiedOrCrossUnitReconciliation() throws Exception {
        Fixture fixture = createFixture();
        Bandeja tray = saveTray(fixture.grabador(), "D02");
        Disco disk = new Disco();
        disk.setClave("RECON-" + UUID.randomUUID());
        disk.setEstado("Operativo");
        disk.setUnidadActual(fixture.unidad());
        disk.setUnidadClave(fixture.unidad().getClave());
        disk = discoRepository.saveAndFlush(disk);

        String unverifiedRequest = """
                {"discoId":%d,"motivo":"Verificación pendiente","confirmacionFisica":false}
                """.formatted(disk.getId());
        mockMvc.perform(post("/api/bandejas/{id}/conciliar", tray.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "supervisor-verification")
                        .header("X-Test-Terminal", fixture.terminal().getNombre())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(unverifiedRequest))
                .andExpect(status().isBadRequest());

        Disco diskOnOtherUnit = new Disco();
        diskOnOtherUnit.setClave("RECON-OTHER-" + UUID.randomUUID());
        diskOnOtherUnit.setEstado("Operativo");
        diskOnOtherUnit.setUnidadClave("OTRA-UNIDAD");
        diskOnOtherUnit = discoRepository.saveAndFlush(diskOnOtherUnit);
        String crossUnitRequest = """
                {"discoId":%d,"motivo":"Verificación física","confirmacionFisica":true}
                """.formatted(diskOnOtherUnit.getId());
        mockMvc.perform(post("/api/bandejas/{id}/conciliar", tray.getId())
                        .header("X-Test-Role", "Supervisor")
                        .header("X-Test-User", "supervisor-verification")
                        .header("X-Test-Terminal", fixture.terminal().getNombre())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(crossUnitRequest))
                .andExpect(status().isForbidden());
        assertEquals(0, asignacionRepository.findByBandejaId(tray.getId()).stream().count());
    }

    @Test
    void restrictsReconciliationToSupervisorsAndAdministrators() throws Exception {
        Fixture fixture = createFixture();
        Bandeja tray = saveTray(fixture.grabador(), "D04");
        Disco disk = new Disco();
        disk.setClave("RECON-ROLE-" + UUID.randomUUID());
        disk.setEstado("Operativo");
        disk.setUnidadActual(fixture.unidad());
        disk.setUnidadClave(fixture.unidad().getClave());
        disk = discoRepository.saveAndFlush(disk);
        String request = """
                {"discoId":%d,"motivo":"Validación del acceso","confirmacionFisica":true}
                """.formatted(disk.getId());

        mockMvc.perform(post("/api/bandejas/{id}/conciliar", tray.getId())
                        .header("X-Test-Role", "Tecnico")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(request))
                .andExpect(status().isForbidden());
        assertEquals(0, asignacionRepository.findByBandejaId(tray.getId()).stream().count());
    }

    private Fixture createFixture() {
        String suffix = UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Terminal terminal = new Terminal();
        terminal.setNombre("Terminal " + suffix);
        terminal.setCodigo("T" + suffix);
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(LocalDateTime.now());
        terminal = terminalRepository.saveAndFlush(terminal);

        Unidad unidad = new Unidad();
        unidad.setClave("U" + suffix);
        unidad.setNombre("Unidad " + suffix);
        unidad.setEstado("Activa");
        unidad.setActivo(true);
        unidad.setTerminal(terminal);
        unidad.setFechaCreacion(LocalDateTime.now());
        unidad = unidadRepository.saveAndFlush(unidad);

        Grabador grabador = new Grabador();
        grabador.setTipo("DVR");
        grabador.setMarca("Marca prueba");
        grabador.setModelo("Modelo " + suffix);
        grabador.setTerminal(terminal);
        grabador.setUnidad(unidad);
        grabador.setCapacidadMaxima(8);
        grabador = grabadorService.save(grabador);
        return new Fixture(terminal, unidad, grabador, "T" + suffix);
    }

    private Bandeja saveTray(Grabador grabador, String position) {
        var response = bandejaService.create(new BandejaRequest(grabador.getId(), position), "test", true);
        return bandejaRepository.findById(response.id()).orElseThrow();
    }

    private record Fixture(Terminal terminal, Unidad unidad, Grabador grabador, String terminalCodigo) {
    }
}
