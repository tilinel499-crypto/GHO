package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.EscaneoIntegridadResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.CasoIntegridadRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class IntegridadServiceImplTest {
    @Test
    void reportsWhenDiskAndAssignedUnitBelongToDifferentTerminals() {
        CasoIntegridadRepository caseRepository = mock(CasoIntegridadRepository.class);
        DiscoRepository diskRepository = mock(DiscoRepository.class);
        AsignacionDiscoActualRepository assignmentRepository = mock(AsignacionDiscoActualRepository.class);
        OrdenTrabajoRepository orderRepository = mock(OrdenTrabajoRepository.class);
        EventoOperativoRepository eventRepository = mock(EventoOperativoRepository.class);
        UsuarioRepository userRepository = mock(UsuarioRepository.class);

        Terminal diskTerminal = new Terminal();
        diskTerminal.setId(1L);
        diskTerminal.setNombre("Terminal Norte");
        Terminal unitTerminal = new Terminal();
        unitTerminal.setId(2L);
        unitTerminal.setNombre("Terminal Sur");
        Unidad unit = new Unidad();
        unit.setId(12L);
        unit.setClave("U-12");
        unit.setTerminal(unitTerminal);
        Disco disk = new Disco();
        disk.setId(34L);
        disk.setClave("D-34");
        disk.setEstado("Activo");
        disk.setUnidadActual(unit);
        disk.setTerminalActual(diskTerminal);

        when(diskRepository.findAll()).thenReturn(List.of(disk));
        when(assignmentRepository.findAllConRelaciones()).thenReturn(List.of());
        when(orderRepository.findByEstadoIgnoreCase("Finalizada")).thenReturn(List.of());
        when(caseRepository.findFirstByHuellaAndEstadoNotOrderByIdDesc(anyString(), anyString()))
                .thenReturn(Optional.empty());
        when(caseRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        when(eventRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        IntegridadServiceImpl service = new IntegridadServiceImpl(
                caseRepository, diskRepository, assignmentRepository, orderRepository, eventRepository, userRepository);
        EscaneoIntegridadResponse result = service.scan("admin", 100);

        assertEquals(1, result.hallazgosDetectados());
        assertEquals("UNIDAD_DISCO_TERMINAL_DESALINEADA", result.casos().get(0).reglaCodigo());
    }
}
