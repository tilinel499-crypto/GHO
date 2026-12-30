package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.ActualizarSeguimientoOperativoRequest;
import mx.gho.trazabilidad.dto.request.CrearSeguimientoOperativoRequest;
import mx.gho.trazabilidad.dto.response.SeguimientoOperativoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;
import mx.gho.trazabilidad.entity.SeguimientoOperativo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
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
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional
public class SeguimientoOperativoService {
    private static final Set<String> PRIORITIES = Set.of("Baja", "Media", "Alta", "Critica", "Crítica");
    private static final Set<String> STATUSES = Set.of("Pendiente", "En proceso", "Bloqueada", "Resuelta");

    private final SeguimientoOperativoRepository followupRepository;
    private final OperacionDiariaTecnicaRepository dailyOperationRepository;
    private final IncidenciaRepository incidentRepository;
    private final OrdenTrabajoRepository workOrderRepository;
    private final IntervencionTecnicaRepository interventionRepository;
    private final MovimientoActivoRepository movementRepository;
    private final RecepcionDiscoRepository receptionRepository;
    private final DiscoRepository diskRepository;
    private final UnidadRepository unitRepository;
    private final EventoOperativoRepository eventRepository;
    private final TerminalAccessService terminalAccessService;
    private final OperationalFeedNotifier operationalFeedNotifier;

    public SeguimientoOperativoService(SeguimientoOperativoRepository followupRepository,
            OperacionDiariaTecnicaRepository dailyOperationRepository,
            IncidenciaRepository incidentRepository,
            OrdenTrabajoRepository workOrderRepository,
            IntervencionTecnicaRepository interventionRepository,
            MovimientoActivoRepository movementRepository,
            RecepcionDiscoRepository receptionRepository,
            DiscoRepository diskRepository,
            UnidadRepository unitRepository,
            EventoOperativoRepository eventRepository,
            TerminalAccessService terminalAccessService,
            OperationalFeedNotifier operationalFeedNotifier) {
        this.followupRepository = followupRepository;
        this.dailyOperationRepository = dailyOperationRepository;
        this.incidentRepository = incidentRepository;
        this.workOrderRepository = workOrderRepository;
        this.interventionRepository = interventionRepository;
        this.movementRepository = movementRepository;
        this.receptionRepository = receptionRepository;
        this.diskRepository = diskRepository;
        this.unitRepository = unitRepository;
        this.eventRepository = eventRepository;
        this.terminalAccessService = terminalAccessService;
        this.operationalFeedNotifier = operationalFeedNotifier;
    }

    @Transactional(readOnly = true)
    public List<SeguimientoOperativoResponse> findAll(String username, boolean globalAccess) {
        boolean jefe = terminalAccessService.isJefe(username);
        boolean globalScope = globalAccess && !jefe;
        List<Terminal> accessibleTerminals = globalScope ? List.of() : terminalAccessService.requireUserTerminals(username);
        Set<String> jefeAliases = jefe ? terminalAccessService.jefeTeamAliases(username) : Set.of();
        return followupRepository.findAllByOrderByActualizadoEnDescIdDesc().stream()
                .filter(followup -> globalScope || accessibleTerminals.stream()
                        .anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(followup.getTerminal())))
                .filter(followup -> !jefe
                        || terminalAccessService.isResponsibleForJefeTeam(jefeAliases, followup.getResponsable()))
                .map(SeguimientoOperativoResponse::from)
                .toList();
    }

    public SeguimientoOperativoResponse create(CrearSeguimientoOperativoRequest request, String username,
            boolean globalAccess) {
        String type = normalizeType(request.tipoObjetivo());
        String targetId = request.idObjetivo().trim();
        if (followupRepository.findByTipoObjetivoAndIdObjetivo(type, targetId).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Este registro ya tiene un seguimiento operativo");
        }

        String terminal = resolveTerminal(type, targetId, username,
                globalAccess && !terminalAccessService.isJefe(username));
        String responsible = request.responsable().trim();
        requireResponsibleAccess(username, terminal, responsible);
        LocalDateTime now = LocalDateTime.now();

        SeguimientoOperativo followup = new SeguimientoOperativo();
        followup.setTipoObjetivo(type);
        followup.setIdObjetivo(targetId);
        followup.setTerminal(terminal);
        followup.setCategoria(request.categoria().trim());
        followup.setPrioridad(normalizePriority(request.prioridad()));
        followup.setEstado("Pendiente");
        followup.setResponsable(responsible);
        followup.setCreadoPor(username);
        followup.setActualizadoPor(username);
        followup.setFechaCreacion(now);
        followup.setActualizadoEn(now);
        SeguimientoOperativo saved = followupRepository.saveAndFlush(followup);
        recordEvent(saved, "SEGUIMIENTO_CREADO", null, snapshot(saved), username,
                "Se creó un seguimiento vinculado a " + type + " " + targetId);
        return SeguimientoOperativoResponse.from(saved);
    }

    public SeguimientoOperativoResponse update(Long id, ActualizarSeguimientoOperativoRequest request,
            String username, boolean globalAccess) {
        SeguimientoOperativo followup = followupRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seguimiento operativo no encontrado"));
        requireFollowupAccess(followup, username, globalAccess);
        requireResponsibleAccess(username, followup.getTerminal(), request.responsable().trim());
        String priority = normalizePriority(request.prioridad());
        String status = request.estado().trim();
        if (!STATUSES.contains(status)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El estado del seguimiento no es válido");
        }

        String previous = snapshot(followup);
        followup.setCategoria(request.categoria().trim());
        followup.setPrioridad(priority);
        followup.setEstado(status);
        followup.setResponsable(request.responsable().trim());
        followup.setActualizadoPor(username);
        followup.setActualizadoEn(LocalDateTime.now());
        SeguimientoOperativo saved = followupRepository.saveAndFlush(followup);
        recordEvent(saved, "SEGUIMIENTO_ACTUALIZADO", previous, snapshot(saved), username, request.nota().trim());
        return SeguimientoOperativoResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public void requireFollowupAccess(Long id, String username, boolean globalAccess) {
        SeguimientoOperativo followup = followupRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Seguimiento operativo no encontrado"));
        requireFollowupAccess(followup, username, globalAccess);
    }

    private void requireFollowupAccess(SeguimientoOperativo followup, String username, boolean globalAccess) {
        boolean jefe = terminalAccessService.isJefe(username);
        if (globalAccess && !jefe) return;
        boolean terminalAccess = terminalAccessService.requireUserTerminals(username).stream()
                .anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(followup.getTerminal()));
        boolean jefeTeamAccess = !jefe
                || terminalAccessService.isResponsibleForJefeTeam(
                        terminalAccessService.jefeTeamAliases(username), followup.getResponsable());
        if (!terminalAccess || !jefeTeamAccess) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Seguimiento operativo no encontrado");
        }
    }

    private void requireResponsibleAccess(String username, String terminal, String responsible) {
        if (responsible.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El responsable es obligatorio");
        }
        terminalAccessService.requireJefeTeamResponsible(username, responsible);
        terminalAccessService.requireCoordinatorResponsible(username, terminal, responsible);
    }

    private String resolveTerminal(String type, String targetId, String username, boolean globalAccess) {
        String terminal;
        switch (type) {
            case "OPERACION_DIARIA" -> {
                OperacionDiariaTecnica operation = dailyOperationRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Operación diaria"));
                Unidad unit = operation.getUnidad();
                terminalAccessService.requireUnitAccess(unit, username, globalAccess);
                terminal = terminalOf(unit);
            }
            case "INCIDENCIA" -> {
                var incident = incidentRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Incidencia"));
                if (incident.getDisco() != null) {
                    terminalAccessService.requireDiskAccess(incident.getDisco(), username, globalAccess);
                    terminal = terminalOf(incident.getDisco());
                } else {
                    Unidad unit = resolveUnit(incident.getActivoId());
                    terminalAccessService.requireUnitAccess(unit, username, globalAccess);
                    terminal = terminalOf(unit);
                }
            }
            case "ORDEN_TRABAJO" -> {
                var order = workOrderRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Orden de trabajo"));
                terminal = order.getTerminal();
                requireTerminalAccess(terminal, username, globalAccess);
            }
            case "INTERVENCION" -> {
                var intervention = interventionRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Intervención"));
                Unidad unit = intervention.getUnidad();
                terminalAccessService.requireUnitAccess(unit, username, globalAccess);
                terminal = terminalOf(unit);
            }
            case "MOVIMIENTO" -> {
                var movement = movementRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Movimiento"));
                Disco disk = movement.getDisco();
                terminalAccessService.requireDiskAccess(disk, username, globalAccess);
                terminal = terminalOf(disk);
                if (terminal == null && movement.getUnidad() != null) terminal = terminalOf(movement.getUnidad());
                if (terminal == null) terminal = terminalFromMovement(movement.getDespues());
                if (terminal == null) terminal = terminalFromMovement(movement.getAntes());
            }
            case "RECEPCION" -> {
                var reception = receptionRepository.findById(parseId(targetId))
                        .orElseThrow(() -> notFound("Recepción"));
                terminal = reception.getTerminal();
                requireTerminalAccess(terminal, username, globalAccess);
            }
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de registro no válido");
        }
        if (terminal == null || terminal.isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede iniciar seguimiento: el registro no tiene una terminal identificable");
        }
        return terminal.trim();
    }

    private Unidad resolveUnit(String identifier) {
        if (identifier == null || identifier.isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La incidencia no tiene una unidad asociada");
        }
        try {
            Unidad byId = unitRepository.findById(Long.parseLong(identifier.trim())).orElse(null);
            if (byId != null) return byId;
        } catch (NumberFormatException ignored) {
            // Asset identifiers may be unit keys instead of database ids.
        }
        return unitRepository.findByClave(identifier.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unidad relacionada con la incidencia no encontrada"));
    }

    private String terminalOf(Disco disk) {
        if (disk.getTerminalActual() != null) return disk.getTerminalActual().getNombre();
        if (disk.getUnidadActual() != null && disk.getUnidadActual().getTerminal() != null) {
            return disk.getUnidadActual().getTerminal().getNombre();
        }
        if (hasText(disk.getTerminalNombre())) return disk.getTerminalNombre().trim();
        return null;
    }

    private String terminalOf(Unidad unit) {
        return unit.getTerminal() == null ? null : unit.getTerminal().getNombre();
    }

    private String terminalFromMovement(String location) {
        if (!hasText(location)) return null;
        String[] parts = location.split("\\s*/\\s*", -1);
        if (parts.length < 2) return null;
        String terminal = parts[1].trim();
        return terminal.isBlank() || "—".equals(terminal) || "Sin asignar".equalsIgnoreCase(terminal)
                ? null : terminal;
    }

    private String snapshot(SeguimientoOperativo followup) {
        return "Categoría: " + followup.getCategoria()
                + "; prioridad: " + followup.getPrioridad()
                + "; estado: " + followup.getEstado()
                + "; responsable: " + followup.getResponsable();
    }

    private void requireTerminalAccess(String terminalName, String username, boolean globalAccess) {
        if (globalAccess) return;
        if (!hasText(terminalName) || terminalAccessService.requireUserTerminals(username).stream()
                .noneMatch(terminal -> terminal.getNombre().equalsIgnoreCase(terminalName.trim()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes acceder a registros de otra terminal.");
        }
    }

    private Long parseId(String rawId) {
        try {
            return Long.parseLong(rawId);
        } catch (NumberFormatException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Identificador de registro no válido");
        }
    }

    private String normalizeType(String type) {
        return type.trim().toUpperCase(Locale.ROOT);
    }

    private String normalizePriority(String priority) {
        String normalized = priority.trim();
        if (!PRIORITIES.contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La prioridad no es válida");
        }
        return "Crítica".equals(normalized) ? "Critica" : normalized;
    }

    private ResponseStatusException notFound(String type) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, type + " no encontrado");
    }

    private void recordEvent(SeguimientoOperativo followup, String action, String previous, String next,
            String username, String note) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("SEGUIMIENTO_OPERATIVO");
        event.setEntidadId(String.valueOf(followup.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota(note);
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
        operationalFeedNotifier.publishAfterCommit();
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
