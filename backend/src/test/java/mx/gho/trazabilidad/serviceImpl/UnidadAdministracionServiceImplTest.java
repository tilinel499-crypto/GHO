package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.UnidadCreateRequest;
import mx.gho.trazabilidad.dto.response.UnidadResponse;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UnidadAdministracionServiceImplTest {
    @Mock private UnidadRepository unidadRepository;
    @Mock private DiscoRepository discoRepository;
    @Mock private TerminalRepository terminalRepository;
    @Mock private EventoOperativoRepository eventoRepository;
    @Mock private GrabadorRepository grabadorRepository;
    @Mock private TerminalAccessService terminalAccessService;
    @Mock private TerminalDefaultService terminalDefaultService;

    private UnidadAdministracionServiceImpl service;
    private Terminal assignedTerminal;

    @BeforeEach
    void setUp() {
        service = new UnidadAdministracionServiceImpl(
                unidadRepository, discoRepository, terminalRepository, eventoRepository,
                grabadorRepository, terminalAccessService, terminalDefaultService);
        assignedTerminal = new Terminal();
        assignedTerminal.setId(7L);
        assignedTerminal.setNombre("Terminal Norte");
        assignedTerminal.setActivo(true);
    }

    @Test
    void supervisorOnlyListsUnitsFromAssignedTerminal() {
        Unidad unit = new Unidad();
        unit.setId(3L);
        unit.setClave("UN-3");
        unit.setNombre("Unidad Norte");
        unit.setTerminal(assignedTerminal);

        when(terminalAccessService.requireUserTerminals("supervisor")).thenReturn(List.of(assignedTerminal));
        when(unidadRepository.findByTerminalIdInOrderByClaveAsc(List.of(7L))).thenReturn(List.of(unit));

        List<UnidadResponse> result = service.findAll("supervisor", false);

        assertEquals(1, result.size());
        assertEquals("UN-3", result.get(0).clave());
        verify(unidadRepository).findByTerminalIdInOrderByClaveAsc(List.of(7L));
    }

    @Test
    void supervisorCannotCreateUnitForAnotherTerminal() {
        when(unidadRepository.findByClave("UN-8")).thenReturn(Optional.empty());
        Terminal otherTerminal = new Terminal();
        otherTerminal.setId(8L);
        otherTerminal.setNombre("Terminal Sur");
        otherTerminal.setActivo(true);
        when(terminalRepository.findById(8L)).thenReturn(Optional.of(otherTerminal));
        doThrow(new ResponseStatusException(HttpStatus.FORBIDDEN))
                .when(terminalAccessService).requireDestinationAccess(otherTerminal, "supervisor", false);

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.create(
                        new UnidadCreateRequest("UN-8", "Unidad Sur", 8L, "Alta territorial"),
                        "supervisor",
                        false));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
    }
}
