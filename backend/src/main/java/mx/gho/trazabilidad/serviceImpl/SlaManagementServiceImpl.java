package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.ActualizarPoliticaSlaRequest;
import mx.gho.trazabilidad.dto.response.EscalamientoSlaResponse;
import mx.gho.trazabilidad.dto.response.PoliticaSlaResponse;
import mx.gho.trazabilidad.entity.EscalamientoSla;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.entity.PoliticaSla;
import mx.gho.trazabilidad.repository.EscalamientoSlaRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.PoliticaSlaRepository;
import mx.gho.trazabilidad.service.SlaManagementService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

@Service
@Transactional
public class SlaManagementServiceImpl implements SlaManagementService {
    private static final List<String> PRIORITIES = List.of("Critica", "Alta", "Media", "Baja");
    private static final Set<String> OPEN_INCIDENT_STATES = Set.of("Abierto", "En proceso");
    private static final Set<String> OPEN_ORDER_STATES = Set.of("Pendiente", "En proceso", "Bloqueada");

    private final PoliticaSlaRepository policyRepository;
    private final EscalamientoSlaRepository escalationRepository;
    private final IncidenciaRepository incidentRepository;
    private final OrdenTrabajoRepository orderRepository;
    private final EventoOperativoRepository eventRepository;

    public SlaManagementServiceImpl(PoliticaSlaRepository policyRepository,
            EscalamientoSlaRepository escalationRepository, IncidenciaRepository incidentRepository,
            OrdenTrabajoRepository orderRepository, EventoOperativoRepository eventRepository) {
        this.policyRepository = policyRepository;
        this.escalationRepository = escalationRepository;
        this.incidentRepository = incidentRepository;
        this.orderRepository = orderRepository;
        this.eventRepository = eventRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<PoliticaSlaResponse> findPolicies() {
        Map<String, PoliticaSla> policies = new LinkedHashMap<>();
        policyRepository.findAll().forEach(policy -> policies.put(normalizePriority(policy.getPrioridad()), policy));
        return PRIORITIES.stream().map(priority -> {
            PoliticaSla policy = policies.get(normalizePriority(priority));
            return policy == null
                    ? new PoliticaSlaResponse(priority, null, null, false, null, null, null)
                    : PoliticaSlaResponse.from(policy);
        }).toList();
    }

    @Override
    public PoliticaSlaResponse updatePolicy(String prioridad, ActualizarPoliticaSlaRequest request, String usuario) {
        String canonicalPriority = canonicalPriority(prioridad);
        if (request.activo() && (request.respuestaMinutos() == null || request.resolucionMinutos() == null)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Define los tiempos aprobados de respuesta y resolución antes de activar la política");
        }
        PoliticaSla policy = policyRepository.findByPrioridadIgnoreCase(canonicalPriority)
                .orElseGet(PoliticaSla::new);
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime activationTime = request.activo()
                ? (policy.isActivo() && policy.getFechaActivacion() != null ? policy.getFechaActivacion() : now)
                : null;
        String previous = describe(policy);
        policy.setPrioridad(canonicalPriority);
        policy.setRespuestaMinutos(request.respuestaMinutos());
        policy.setResolucionMinutos(request.resolucionMinutos());
        policy.setActivo(request.activo());
        policy.setFechaActivacion(activationTime);
        policy.setActualizadoPor(usuario);
        policy.setFechaActualizacion(now);
        PoliticaSla saved = policyRepository.save(policy);
        recordPolicyEvent(saved, previous, usuario);
        return PoliticaSlaResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public List<EscalamientoSlaResponse> findEscalations(int limite) {
        return escalationRepository.findAllByOrderByFechaEscalamientoDesc(
                        escalationPage(limite))
                .stream().map(EscalamientoSlaResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<EscalamientoSlaResponse> findEscalations(int limite, Set<String> terminales) {
        if (terminales.isEmpty()) return List.of();
        return escalationRepository.findAllByTerminalInOrderByFechaEscalamientoDesc(terminales,
                        escalationPage(limite))
                .stream().map(EscalamientoSlaResponse::from).toList();
    }

    private PageRequest escalationPage(int limit) {
        return PageRequest.of(0, Math.max(1, Math.min(limit, 200)));
    }

    @Override
    @Scheduled(fixedDelayString = "${gho.sla.scan-interval-ms:60000}")
    public void scanForEscalations() {
        LocalDateTime now = LocalDateTime.now();
        Map<String, PoliticaSla> policies = new LinkedHashMap<>();
        policyRepository.findByActivoTrue().forEach(policy ->
                policies.put(normalizePriority(policy.getPrioridad()), policy));

        for (Incidencia incident : incidentRepository.findByEstadoIn(OPEN_INCIDENT_STATES)) {
            PoliticaSla policy = policies.get(normalizePriority(incident.getSeveridad()));
            LocalDateTime start = policy == null
                    ? incident.getFechaCreacion()
                    : laterOf(incident.getFechaCreacion(), policy.getFechaActivacion());
            if (policy != null && incident.getFechaPrimeraRespuesta() == null) {
                escalateIfDue("INCIDENCIA", String.valueOf(incident.getId()), "RESPUESTA",
                        incident.getSeveridad(), start.plusMinutes(policy.getRespuestaMinutos()), now,
                        incident.getResponsable(), incidentTerminal(incident),
                        "Incidencia #" + incident.getId() + " sin primera respuesta; " + incident.getTipo());
            }
            Integer resolutionMinutes = policy == null ? null : policy.getResolucionMinutos();
            LocalDateTime resolutionStart = start;
            if (incident.getSlaHoras() != null) {
                resolutionMinutes = incident.getSlaHoras() * 60;
                resolutionStart = incident.getFechaCreacion();
            }
            if (resolutionMinutes != null) {
                LocalDateTime deadline = resolutionStart.plusMinutes(resolutionMinutes);
                escalateIfDue("INCIDENCIA", String.valueOf(incident.getId()), "RESOLUCION",
                        incident.getSeveridad(), deadline, now, incident.getResponsable(),
                        incidentTerminal(incident),
                        "Incidencia #" + incident.getId() + " permanece sin resolver; " + incident.getTipo());
            }
        }

        for (OrdenTrabajo order : orderRepository.findByEstadoIn(OPEN_ORDER_STATES)) {
            PoliticaSla policy = policies.get(normalizePriority(order.getPrioridad()));
            LocalDateTime start = policy == null
                    ? order.getFechaCreacion()
                    : laterOf(order.getFechaCreacion(), policy.getFechaActivacion());
            if (policy != null && order.getFechaInicio() == null) {
                escalateIfDue("ORDEN_TRABAJO", String.valueOf(order.getId()), "RESPUESTA",
                        order.getPrioridad(), start.plusMinutes(policy.getRespuestaMinutos()), now,
                        order.getResponsable(), order.getTerminal(),
                        "Orden #" + order.getId() + " sin inicio de atención; " + order.getTitulo());
            }
            if (policy != null) {
                escalateIfDue("ORDEN_TRABAJO", String.valueOf(order.getId()), "RESOLUCION",
                        order.getPrioridad(), start.plusMinutes(policy.getResolucionMinutos()), now,
                        order.getResponsable(), order.getTerminal(),
                        "Orden #" + order.getId() + " permanece pendiente; " + order.getTitulo());
            } else if (order.getVencimiento() != null) {
                LocalDateTime dueAt = order.getVencimiento().plusDays(1).atStartOfDay();
                escalateIfDue("ORDEN_TRABAJO", String.valueOf(order.getId()), "RESOLUCION",
                        order.getPrioridad(), dueAt, now, order.getResponsable(), order.getTerminal(),
                        "Orden #" + order.getId() + " excedió su fecha objetivo; " + order.getTitulo());
            }
        }
    }

    private void escalateIfDue(String entityType, String entityId, String phase, String priority,
            LocalDateTime deadline, LocalDateTime now, String responsible, String terminal, String detail) {
        if (now.isBefore(deadline)
                || escalationRepository.existsByEntidadTipoAndEntidadIdAndFase(entityType, entityId, phase)) {
            return;
        }
        EscalamientoSla escalation = new EscalamientoSla();
        escalation.setEntidadTipo(entityType);
        escalation.setEntidadId(entityId);
        escalation.setFase(phase);
        escalation.setPrioridad(priority);
        escalation.setFechaObjetivo(deadline);
        escalation.setFechaEscalamiento(now);
        escalation.setResponsable(limit(responsible == null || responsible.isBlank()
                ? "Sin responsable definido" : responsible, 100));
        escalation.setTerminal(limit(terminal == null || terminal.isBlank()
                ? "Sin terminal definida" : terminal, 120));
        escalation.setDetalle(limit(detail, 500));
        EscalamientoSla saved = escalationRepository.save(escalation);

        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("SLA_ESCALAMIENTO");
        event.setEntidadId(String.valueOf(saved.getId()));
        event.setAccion("ESCALADO_" + phase);
        event.setUsuario("Sistema");
        event.setValorNuevo(entityType + " #" + entityId);
        event.setNota("Aviso enviado a Supervisor y Administrador dentro de HDO. " + detail);
        event.setFecha(now);
        eventRepository.save(event);
    }

    private void recordPolicyEvent(PoliticaSla policy, String previous, String user) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("POLITICA_SLA");
        event.setEntidadId(policy.getPrioridad());
        event.setAccion("POLITICA_SLA_ACTUALIZADA");
        event.setUsuario(user);
        event.setValorAnterior(previous);
        event.setValorNuevo(describe(policy));
        event.setNota(policy.isActivo()
                ? "Política activa. El cómputo de los casos abiertos comienza desde la activación o creación, la que sea posterior."
                : "Política desactivada; no se generan nuevos escalamientos globales para esta prioridad.");
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }

    private String describe(PoliticaSla policy) {
        if (policy.getPrioridad() == null) return "Sin política";
        return policy.getPrioridad() + ": respuesta=" + policy.getRespuestaMinutos()
                + " min; resolución=" + policy.getResolucionMinutos() + " min; activa=" + policy.isActivo();
    }

    private String canonicalPriority(String value) {
        String normalized = normalizePriority(value);
        return PRIORITIES.stream().filter(priority -> normalizePriority(priority).equals(normalized))
                .findFirst().orElseThrow(() ->
                        new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad SLA no válida"));
    }

    private String normalizePriority(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .trim()
                .toLowerCase(Locale.ROOT);
    }

    private LocalDateTime laterOf(LocalDateTime createdAt, LocalDateTime activatedAt) {
        if (activatedAt == null || createdAt == null || createdAt.isAfter(activatedAt)) return createdAt;
        return activatedAt;
    }

    private String incidentTerminal(Incidencia incident) {
        if (incident.getDisco() != null && incident.getDisco().getTerminalNombre() != null
                && !incident.getDisco().getTerminalNombre().isBlank()) {
            return incident.getDisco().getTerminalNombre();
        }
        return "Sin terminal definida";
    }

    private String limit(String value, int maxLength) {
        return value.length() <= maxLength ? value : value.substring(0, maxLength);
    }
}
