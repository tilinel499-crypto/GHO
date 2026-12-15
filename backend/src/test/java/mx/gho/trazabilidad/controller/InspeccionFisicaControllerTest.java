package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.request.InspeccionFisicaRequest;
import mx.gho.trazabilidad.entity.InspeccionFisica;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.InspeccionFisicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class InspeccionFisicaControllerTest {
    private InspeccionFisicaRepository inspectionRepository;
    private UnidadRepository unitRepository;
    private TerminalAccessService terminalAccessService;
    private InspeccionFisicaController controller;

    @BeforeEach
    void setUp() {
        inspectionRepository = mock(InspeccionFisicaRepository.class);
        unitRepository = mock(UnidadRepository.class);
        terminalAccessService = mock(TerminalAccessService.class);
        controller = new InspeccionFisicaController(inspectionRepository, unitRepository, mock(DiscoRepository.class),
                mock(BandejaRepository.class), mock(EventoOperativoRepository.class), terminalAccessService);
    }

    @Test
    void rejectsDiskStateWhenNoDiskWasSelected() {
        InspeccionFisicaRequest request = new InspeccionFisicaRequest(
                1L, null, null, "BIEN", "NO_APLICA", "BIEN", "BIEN", "BIEN", null);

        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.create(request, auxiliary()));

        assertEquals(400, error.getStatusCode().value());
        verify(unitRepository, never()).findById(any());
    }

    @Test
    void persistsInspectionForTheAuthorizedUnit() {
        Unidad unit = new Unidad();
        unit.setId(7L);
        unit.setClave("U-100");
        when(unitRepository.findById(7L)).thenReturn(Optional.of(unit));
        when(inspectionRepository.saveAndFlush(any())).thenAnswer(invocation -> {
            InspeccionFisica saved = invocation.getArgument(0);
            saved.setId(41L);
            return saved;
        });
        InspeccionFisicaRequest request = new InspeccionFisicaRequest(
                7L, null, null, "NO_APLICA", "NO_APLICA", "BIEN", "BIEN", "BIEN", "Todo correcto");

        var response = controller.create(request, auxiliary());

        assertEquals(41L, response.id());
        assertEquals("SIN_HALLAZGOS", response.resultado());
        assertEquals("aux-1", response.autor());
        verify(terminalAccessService).requireUnitAccess(unit, "aux-1", false);
    }

    private UsernamePasswordAuthenticationToken auxiliary() {
        return new UsernamePasswordAuthenticationToken("aux-1", "n/a",
                List.of(new SimpleGrantedAuthority("ROLE_Auxiliar")));
    }
}
