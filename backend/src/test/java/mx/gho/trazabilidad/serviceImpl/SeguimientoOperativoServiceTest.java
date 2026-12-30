package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.SeguimientoOperativo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.MovimientoActivoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.RecepcionDiscoRepository;
import mx.gho.trazabilidad.repository.SeguimientoOperativoRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.when;
import static org.springframework.http.HttpStatus.NOT_FOUND;

@ExtendWith(MockitoExtension.class)
class SeguimientoOperativoServiceTest {
    @Mock private SeguimientoOperativoRepository followupRepository;
    @Mock private OperacionDiariaTecnicaRepository dailyOperationRepository;
    @Mock private IncidenciaRepository incidentRepository;
    @Mock private OrdenTrabajoRepository workOrderRepository;
    @Mock private IntervencionTecnicaRepository interventionRepository;
    @Mock private MovimientoActivoRepository movementRepository;
    @Mock private RecepcionDiscoRepository receptionRepository;
    @Mock private DiscoRepository diskRepository;
    @Mock private UnidadRepository unitRepository;
    @Mock private EventoOperativoRepository eventRepository;
    @Mock private TerminalAccessService terminalAccessService;

    private SeguimientoOperativoService service;

    @BeforeEach
    void setUp() {
        service = new SeguimientoOperativoService(followupRepository, dailyOperationRepository, incidentRepository,
                workOrderRepository, interventionRepository, movementRepository, receptionRepository,
                diskRepository, unitRepository, eventRepository, terminalAccessService,
                new OperationalFeedNotifier(event -> { }));
    }

    @Test
    void hidesFollowupFromUsersOutsideItsTerminal() {
        SeguimientoOperativo followup = followup("Atlacomulco");
        when(followupRepository.findById(7L)).thenReturn(Optional.of(followup));
        when(terminalAccessService.requireUserTerminals("tecnico-a")).thenReturn(List.of(terminal("Toluca")));
        when(terminalAccessService.isJefe("tecnico-a")).thenReturn(false);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.requireFollowupAccess(7L, "tecnico-a", false));

        assertEquals(NOT_FOUND, error.getStatusCode());
    }

    @Test
    void allowsFollowupForUsersAssignedToItsTerminal() {
        SeguimientoOperativo followup = followup("Atlacomulco");
        when(followupRepository.findById(7L)).thenReturn(Optional.of(followup));
        when(terminalAccessService.requireUserTerminals("tecnico-a")).thenReturn(List.of(terminal("Atlacomulco")));
        when(terminalAccessService.isJefe("tecnico-a")).thenReturn(false);

        assertDoesNotThrow(() -> service.requireFollowupAccess(7L, "tecnico-a", false));
    }

    @Test
    void chiefGlobalAuthorityDoesNotBypassTerminalAndTeamFilters() {
        Set<String> teamAliases = Set.of("jefe-a", "tecnico-a");
        SeguimientoOperativo teamFollowup = followup("Atlacomulco");
        teamFollowup.setResponsable("tecnico-a");
        SeguimientoOperativo unrelatedTeamFollowup = followup("Atlacomulco");
        unrelatedTeamFollowup.setResponsable("tecnico-b");
        SeguimientoOperativo foreignTerminalFollowup = followup("Guadalajara");
        foreignTerminalFollowup.setResponsable("tecnico-a");
        when(followupRepository.findAllByOrderByActualizadoEnDescIdDesc())
                .thenReturn(List.of(teamFollowup, unrelatedTeamFollowup, foreignTerminalFollowup));
        when(terminalAccessService.isJefe("jefe-a")).thenReturn(true);
        when(terminalAccessService.requireUserTerminals("jefe-a")).thenReturn(List.of(terminal("Atlacomulco")));
        when(terminalAccessService.jefeTeamAliases("jefe-a")).thenReturn(teamAliases);
        when(terminalAccessService.isResponsibleForJefeTeam(teamAliases, "tecnico-a")).thenReturn(true);
        when(terminalAccessService.isResponsibleForJefeTeam(teamAliases, "tecnico-b")).thenReturn(false);

        var result = service.findAll("jefe-a", true);

        assertEquals(1, result.size());
        assertEquals("tecnico-a", result.get(0).responsable());
        assertEquals("Atlacomulco", result.get(0).terminal());
    }

    @Test
    void chiefGlobalAuthorityCannotOpenFollowupFromAnotherTerminal() {
        SeguimientoOperativo followup = followup("Guadalajara");
        followup.setResponsable("tecnico-a");
        Set<String> teamAliases = Set.of("jefe-a", "tecnico-a");
        when(followupRepository.findById(7L)).thenReturn(Optional.of(followup));
        when(terminalAccessService.isJefe("jefe-a")).thenReturn(true);
        when(terminalAccessService.requireUserTerminals("jefe-a")).thenReturn(List.of(terminal("Atlacomulco")));
        when(terminalAccessService.jefeTeamAliases("jefe-a")).thenReturn(teamAliases);
        when(terminalAccessService.isResponsibleForJefeTeam(teamAliases, "tecnico-a")).thenReturn(true);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> service.requireFollowupAccess(7L, "jefe-a", true));

        assertEquals(NOT_FOUND, error.getStatusCode());
    }

    private SeguimientoOperativo followup(String terminalName) {
        SeguimientoOperativo followup = new SeguimientoOperativo();
        followup.setTerminal(terminalName);
        followup.setResponsable("tecnico-a");
        return followup;
    }

    private Terminal terminal(String name) {
        Terminal terminal = new Terminal();
        terminal.setNombre(name);
        return terminal;
    }
}
