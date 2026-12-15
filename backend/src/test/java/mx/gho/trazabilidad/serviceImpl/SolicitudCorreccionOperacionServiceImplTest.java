package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CrearSolicitudCorreccionRequest;
import mx.gho.trazabilidad.dto.request.DecisionSolicitudCorreccionRequest;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;
import mx.gho.trazabilidad.entity.SolicitudCorreccionOperacion;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.SolicitudCorreccionOperacionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class SolicitudCorreccionOperacionServiceImplTest {
    private SolicitudCorreccionOperacionRepository requestRepository;
    private OperacionDiariaTecnicaRepository operationRepository;
    private SolicitudCorreccionOperacionServiceImpl service;

    @BeforeEach
    void setUp() {
        requestRepository = mock(SolicitudCorreccionOperacionRepository.class);
        operationRepository = mock(OperacionDiariaTecnicaRepository.class);
        service = new SolicitudCorreccionOperacionServiceImpl(requestRepository, operationRepository,
                mock(EventoOperativoRepository.class), mock(TerminalAccessService.class));
    }

    @Test
    void onlyOperationOwnerCanRequestCorrection() {
        OperacionDiariaTecnica operation = operation("other-user");
        when(operationRepository.findById(5L)).thenReturn(Optional.of(operation));

        ResponseStatusException error = assertThrows(ResponseStatusException.class, () -> service.create(
                new CrearSolicitudCorreccionRequest(5L, "El disco capturado no corresponde.", "El disco correcto es D1-9."),
                "aux-1"));

        assertEquals(403, error.getStatusCode().value());
        verify(requestRepository, never()).saveAndFlush(any());
    }

    @Test
    void approvalRecordsDecisionWithoutChangingOriginalOperation() {
        OperacionDiariaTecnica operation = operation("aux-1");
        Disco diskDown = new Disco();
        diskDown.setClave("D1-1");
        Disco diskUp = new Disco();
        diskUp.setClave("D2-2");
        operation.setDiscoBaja(diskDown);
        operation.setDiscoSube(diskUp);

        SolicitudCorreccionOperacion request = new SolicitudCorreccionOperacion();
        request.setId(9L);
        request.setOperacion(operation);
        request.setEstado("PENDIENTE_APROBACION");
        request.setMotivo("La operación se capturó en la unidad equivocada.");
        request.setCorreccionPropuesta("La unidad correcta es U-100.");
        when(requestRepository.findByIdForUpdate(9L)).thenReturn(Optional.of(request));
        when(requestRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var result = service.decide(9L, new DecisionSolicitudCorreccionRequest("APROBAR", "Verificado en campo."),
                "admin", true);

        assertEquals("APROBADA", result.estado());
        assertEquals("aux-1", operation.getResponsable());
        assertEquals("D1-1", operation.getDiscoBaja().getClave());
        assertEquals("D2-2", operation.getDiscoSube().getClave());
        assertEquals("APROBADA", request.getEstado());
    }

    private OperacionDiariaTecnica operation(String responsible) {
        OperacionDiariaTecnica operation = new OperacionDiariaTecnica();
        operation.setUnidad(new Unidad());
        operation.setResponsable(responsible);
        return operation;
    }
}
