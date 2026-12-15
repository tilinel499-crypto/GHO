package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.CrearSolicitudCorreccionRequest;
import mx.gho.trazabilidad.dto.request.DecisionSolicitudCorreccionRequest;
import mx.gho.trazabilidad.dto.response.SolicitudCorreccionOperacionResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.SolicitudCorreccionOperacion;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.SolicitudCorreccionOperacionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional
public class SolicitudCorreccionOperacionServiceImpl {
    private final SolicitudCorreccionOperacionRepository requestRepository;
    private final OperacionDiariaTecnicaRepository operationRepository;
    private final EventoOperativoRepository eventRepository;
    private final TerminalAccessService terminalAccessService;

    public SolicitudCorreccionOperacionServiceImpl(SolicitudCorreccionOperacionRepository requestRepository,
            OperacionDiariaTecnicaRepository operationRepository, EventoOperativoRepository eventRepository,
            TerminalAccessService terminalAccessService) {
        this.requestRepository = requestRepository;
        this.operationRepository = operationRepository;
        this.eventRepository = eventRepository;
        this.terminalAccessService = terminalAccessService;
    }

    public SolicitudCorreccionOperacionResponse create(CrearSolicitudCorreccionRequest body, String username) {
        var operation = operationRepository.findById(body.operacionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Operación diaria no encontrada"));
        terminalAccessService.requireUnitAccess(operation.getUnidad(), username, false);
        if (!operation.getResponsable().equalsIgnoreCase(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo quien registró la operación puede solicitar su corrección.");
        }

        SolicitudCorreccionOperacion request = new SolicitudCorreccionOperacion();
        request.setOperacion(operation);
        request.setMotivo(body.motivo().trim());
        request.setCorreccionPropuesta(body.correccionPropuesta().trim());
        request.setEstado("PENDIENTE_APROBACION");
        request.setSolicitante(username);
        request.setFechaCreacion(LocalDateTime.now());
        SolicitudCorreccionOperacion saved = requestRepository.saveAndFlush(request);
        recordEvent(saved, "CORRECCION_SOLICITADA", null, saved.getEstado(), saved.getMotivo(), username);
        return SolicitudCorreccionOperacionResponse.from(saved);
    }

    public SolicitudCorreccionOperacionResponse decide(Long id, DecisionSolicitudCorreccionRequest body,
            String username, boolean globalAccess) {
        SolicitudCorreccionOperacion request = requestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud no encontrada"));
        terminalAccessService.requireUnitAccess(request.getOperacion().getUnidad(), username, globalAccess);
        if (!"PENDIENTE_APROBACION".equals(request.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La solicitud ya fue atendida.");
        }
        String decision = body.decision().trim().toUpperCase(Locale.ROOT);
        if (!Set.of("APROBAR", "RECHAZAR").contains(decision)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La decisión debe ser APROBAR o RECHAZAR.");
        }
        String note = body.nota() == null ? "" : body.nota().trim();
        if ("RECHAZAR".equals(decision) && note.length() < 10) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Documenta al menos 10 caracteres para rechazar la solicitud.");
        }

        String previous = request.getEstado();
        request.setEstado("APROBAR".equals(decision) ? "APROBADA" : "RECHAZADA");
        request.setAprobador(username);
        request.setNotaDecision(note.isBlank() ? null : note);
        request.setFechaDecision(LocalDateTime.now());
        SolicitudCorreccionOperacion saved = requestRepository.save(request);
        String auditNote = "La operación original se conserva sin cambios. " + (note.isBlank() ? "" : note);
        recordEvent(saved, "APROBAR".equals(decision) ? "CORRECCION_AUTORIZADA" : "CORRECCION_RECHAZADA",
                previous, saved.getEstado(), auditNote, username);
        return SolicitudCorreccionOperacionResponse.from(saved);
    }

    private void recordEvent(SolicitudCorreccionOperacion request, String action, String previous, String next,
            String note, String username) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("SOLICITUD_CORRECCION");
        event.setEntidadId(String.valueOf(request.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota(note);
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }
}
