package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.SolicitudTerminal;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.SolicitudTerminalRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.repository.RegionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class SolicitudTerminalServiceTest {
    @Mock private SolicitudTerminalRepository requestRepository;
    @Mock private UsuarioRepository userRepository;
    @Mock private TerminalRepository terminalRepository;
    @Mock private OperacionDiariaTecnicaRepository operationRepository;
    @Mock private EventoOperativoRepository eventRepository;
    @Mock private TerminalAccessService terminalAccessService;
    @Mock private TerminalLogoStorageService logoStorage;
    @Mock private RegionRepository regionRepository;

    private SolicitudTerminalService service;
    private Usuario chief;

    @BeforeEach
    void setUp() {
        service = new SolicitudTerminalService(requestRepository, userRepository, terminalRepository,
                operationRepository, eventRepository, terminalAccessService, logoStorage, regionRepository);
        Rol role = new Rol();
        role.setNombre("Jefe");
        chief = new Usuario();
        chief.setId(25L);
        chief.setNombre("Jefa Norte");
        chief.setUsername("jefa-norte");
        chief.setRol(role);
        chief.setActivo(true);
    }

    @Test
    void chiefRequestIsPersistedAsPendingAndCodeIsNormalized() {
        when(userRepository.findByUsername("jefa-norte")).thenReturn(Optional.of(chief));
        when(terminalRepository.existsByCodigoIgnoreCase("NOR2")).thenReturn(false);
        when(requestRepository.existsByCodigoTerminalIgnoreCaseAndEstado("NOR2", "PENDIENTE")).thenReturn(false);
        when(logoStorage.store(null)).thenReturn(null);
        when(requestRepository.saveAndFlush(any(SolicitudTerminal.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
        when(eventRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var response = service.createRequest("jefa-norte", "Terminal Norte 2", "nor2", "Sonora", null);

        assertEquals("NOR2", response.codigoTerminal());
        assertEquals("PENDIENTE", response.estado());
        assertEquals("Jefa Norte", response.solicitante());
    }

    @Test
    void nonChiefCannotRequestTerminal() {
        Rol technicianRole = new Rol();
        technicianRole.setNombre("Tecnico");
        Usuario technician = new Usuario();
        technician.setUsername("tecnico");
        technician.setRol(technicianRole);
        technician.setActivo(true);
        when(userRepository.findByUsername("tecnico")).thenReturn(Optional.of(technician));

        ResponseStatusException exception = assertThrows(ResponseStatusException.class,
                () -> service.createRequest("tecnico", "Terminal Sur", "SUR2", null, null));

        assertEquals(HttpStatus.FORBIDDEN, exception.getStatusCode());
        verify(requestRepository, never()).saveAndFlush(any());
    }

    @Test
    void approvalCreatesTerminalAndAssignsItToRequestingChief() {
        SolicitudTerminal request = new SolicitudTerminal();
        request.setSolicitante(chief);
        request.setNombreTerminal("Terminal Norte 2");
        request.setCodigoTerminal("NOR2");
        request.setUbicacion("Sonora");
        request.setEstado("PENDIENTE");
        Region region = new Region();
        region.setId(3L);
        region.setNombre("Norte");
        when(requestRepository.findByIdForUpdate(4L)).thenReturn(Optional.of(request));
        when(terminalRepository.existsByCodigoIgnoreCase("NOR2")).thenReturn(false);
        when(regionRepository.findById(3L)).thenReturn(Optional.of(region));
        when(terminalRepository.saveAndFlush(any(Terminal.class))).thenAnswer(invocation -> {
            Terminal terminal = invocation.getArgument(0);
            terminal.setId(44L);
            return terminal;
        });
        when(userRepository.findById(25L)).thenReturn(Optional.of(chief));
        when(userRepository.save(any(Usuario.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(requestRepository.save(any(SolicitudTerminal.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(eventRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var approved = service.approve(4L, 3L, "admin");

        assertEquals(44L, approved.id());
        assertEquals("Norte", approved.regionNombre());
        assertEquals("APROBADA", request.getEstado());
        assertEquals("admin", request.getRevisadaPor());
        assertEquals(1, chief.getTerminalesACargo().size());
        assertEquals(44L, chief.getTerminalesACargo().iterator().next().getId());
    }
}
