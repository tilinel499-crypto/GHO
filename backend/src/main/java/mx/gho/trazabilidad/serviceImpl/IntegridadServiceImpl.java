package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.CasoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.EscaneoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.IntegridadTecnicoResponse;
import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.CasoIntegridad;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.CasoIntegridadRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.service.IntegridadService;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;

@Service
@Transactional
public class IntegridadServiceImpl implements IntegridadService {
    private static final String PENDIENTE = "PENDIENTE";
    private static final String EN_REVISION = "EN_REVISION";
    private static final String RESUELTO = "RESUELTO";

    private final CasoIntegridadRepository casoRepository;
    private final DiscoRepository discoRepository;
    private final AsignacionDiscoActualRepository asignacionRepository;
    private final OrdenTrabajoRepository ordenRepository;
    private final EventoOperativoRepository eventoRepository;
    private final UsuarioRepository usuarioRepository;

    public IntegridadServiceImpl(CasoIntegridadRepository casoRepository, DiscoRepository discoRepository,
            AsignacionDiscoActualRepository asignacionRepository, OrdenTrabajoRepository ordenRepository,
            EventoOperativoRepository eventoRepository, UsuarioRepository usuarioRepository) {
        this.casoRepository = casoRepository;
        this.discoRepository = discoRepository;
        this.asignacionRepository = asignacionRepository;
        this.ordenRepository = ordenRepository;
        this.eventoRepository = eventoRepository;
        this.usuarioRepository = usuarioRepository;
    }

    @Override
    @Transactional(readOnly = true)
    public List<CasoIntegridadResponse> findCases(String estado, int limite, String tecnicoAsignado) {
        String normalized = estado == null || estado.isBlank() ? null : estado.trim().toUpperCase(Locale.ROOT);
        if (normalized != null && !List.of(PENDIENTE, EN_REVISION, RESUELTO).contains(normalized)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de caso de integridad no válido");
        }
        PageRequest page = PageRequest.of(0, Math.max(1, Math.min(limite, 500)));
        List<CasoIntegridad> cases;
        if (tecnicoAsignado != null) {
            cases = normalized == null
                    ? casoRepository.findByTecnicoAsignadoOrderByUltimaDeteccionDesc(tecnicoAsignado, page)
                    : casoRepository.findByEstadoAndTecnicoAsignadoOrderByUltimaDeteccionDesc(
                            normalized, tecnicoAsignado, page);
        } else {
            cases = normalized == null
                    ? casoRepository.findAllByOrderByUltimaDeteccionDesc(page)
                    : casoRepository.findByEstadoOrderByUltimaDeteccionDesc(normalized, page);
        }
        return cases.stream().map(CasoIntegridadResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<IntegridadTecnicoResponse> findTechnicians() {
        return usuarioRepository.findByActivoTrueAndRol_NombreOrderByNombreAsc("Tecnico").stream()
                .map(IntegridadTecnicoResponse::from)
                .toList();
    }

    @Override
    public EscaneoIntegridadResponse scan(String usuario, int limite) {
        LocalDateTime scannedAt = LocalDateTime.now();
        Map<String, Finding> findings = collectFindings();
        int boundedLimit = Math.max(1, Math.min(limite, 2000));
        if (findings.size() > boundedLimit) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El análisis superó el límite seguro de hallazgos; acota los datos antes de volver a ejecutarlo");
        }

        int created = 0;
        int updated = 0;
        List<CasoIntegridadResponse> affected = new ArrayList<>();
        for (Finding finding : findings.values()) {
            CasoIntegridad caso = casoRepository
                    .findFirstByHuellaAndEstadoNotOrderByIdDesc(finding.fingerprint(), RESUELTO)
                    .orElse(null);
            boolean newCase = caso == null;
            if (caso == null) {
                caso = new CasoIntegridad();
                caso.setHuella(finding.fingerprint());
                caso.setReglaCodigo(finding.ruleCode());
                caso.setSeveridad(finding.severity());
                caso.setEntidadTipo(finding.entityType());
                caso.setEntidadId(finding.entityId());
                caso.setResumen(finding.summary());
                caso.setEvidencia(finding.evidence());
                caso.setEstado(PENDIENTE);
                caso.setFechaPrimeraDeteccion(scannedAt);
                caso.setOcurrencias(1);
                created++;
            } else {
                caso.setOcurrencias(caso.getOcurrencias() + 1);
                updated++;
            }
            caso.setReglaCodigo(finding.ruleCode());
            caso.setSeveridad(finding.severity());
            caso.setEntidadTipo(finding.entityType());
            caso.setEntidadId(finding.entityId());
            caso.setResumen(finding.summary());
            caso.setEvidencia(finding.evidence());
            caso.setUltimaDeteccion(scannedAt);
            CasoIntegridad saved = casoRepository.save(caso);
            recordEvent(saved, newCase ? "HALLAZGO_DETECTADO" : "HALLAZGO_REDETECTADO",
                    null, caso.getEstado(), usuario,
                    "Regla " + saved.getReglaCodigo() + "; ocurrencias: " + saved.getOcurrencias());
            affected.add(CasoIntegridadResponse.from(saved));
        }
        return new EscaneoIntegridadResponse(scannedAt, findings.size(), created, updated,
                affected);
    }

    @Override
    public CasoIntegridadResponse updateCase(Long id, String estado, String nota, String usuario) {
        CasoIntegridad caso = casoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Caso de integridad no encontrado"));
        String next = estado.trim().toUpperCase(Locale.ROOT);
        String previous = caso.getEstado();
        if (RESUELTO.equals(previous) || (!PENDIENTE.equals(previous) && !EN_REVISION.equals(previous))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El caso ya fue resuelto y no admite cambios");
        }
        if (EN_REVISION.equals(next) && !PENDIENTE.equals(previous)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El caso ya está en revisión");
        }
        caso.setEstado(next);
        if (RESUELTO.equals(next)) {
            caso.setResueltoPor(usuario);
            caso.setFechaResolucion(LocalDateTime.now());
            caso.setNotaResolucion(nota.trim());
        }
        CasoIntegridad saved = casoRepository.save(caso);
        recordEvent(saved, "CASO_" + next, previous, next, usuario, nota.trim());
        return CasoIntegridadResponse.from(saved);
    }

    @Override
    public CasoIntegridadResponse assignCase(Long id, String tecnicoUsername, LocalDate fechaObjetivo,
            String usuario) {
        CasoIntegridad caso = findOpenCase(id);
        String normalizedUsername = tecnicoUsername.trim();
        Usuario technician = usuarioRepository.findByUsername(normalizedUsername)
                .filter(Usuario::isActivo)
                .filter(candidate -> "Tecnico".equalsIgnoreCase(candidate.getRol().getNombre()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Selecciona una cuenta técnica activa"));

        String previousAssignment = assignmentSummary(caso.getTecnicoAsignado(), caso.getFechaObjetivo());
        String nextAssignment = assignmentSummary(technician.getUsername(), fechaObjetivo);
        boolean reassignment = caso.getTecnicoAsignado() != null;
        caso.setTecnicoAsignado(technician.getUsername());
        caso.setAsignadoPor(usuario);
        caso.setFechaAsignacion(LocalDateTime.now());
        caso.setFechaObjetivo(fechaObjetivo);
        CasoIntegridad saved = casoRepository.save(caso);
        recordEvent(saved, reassignment ? "CASO_REASIGNADO" : "CASO_ASIGNADO",
                previousAssignment, nextAssignment, usuario,
                "Asignación a " + technician.getNombre() + " (" + technician.getUsername()
                        + "); fecha objetivo " + fechaObjetivo);
        return CasoIntegridadResponse.from(saved);
    }

    @Override
    public CasoIntegridadResponse startReview(Long id, String nota, String usuario) {
        CasoIntegridad caso = findOpenCase(id);
        if (!usuario.equals(caso.getTecnicoAsignado())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo el técnico asignado puede iniciar la revisión");
        }
        if (!PENDIENTE.equals(caso.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El caso ya se encuentra en revisión");
        }
        caso.setEstado(EN_REVISION);
        CasoIntegridad saved = casoRepository.save(caso);
        recordEvent(saved, "CASO_EN_REVISION", PENDIENTE, EN_REVISION, usuario, nota.trim());
        return CasoIntegridadResponse.from(saved);
    }

    private CasoIntegridad findOpenCase(Long id) {
        CasoIntegridad caso = casoRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Caso de integridad no encontrado"));
        if (RESUELTO.equals(caso.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El caso ya fue resuelto y no admite cambios");
        }
        return caso;
    }

    private String assignmentSummary(String username, LocalDate targetDate) {
        if (username == null) {
            return null;
        }
        return username + " | " + targetDate;
    }

    private Map<String, Finding> collectFindings() {
        Map<String, Finding> findings = new LinkedHashMap<>();
        List<Disco> disks = discoRepository.findAll();
        Map<String, List<Disco>> bySerial = new LinkedHashMap<>();
        for (Disco disk : disks) {
            if (disk.getNumeroSerie() != null && !disk.getNumeroSerie().isBlank()) {
                String serial = disk.getNumeroSerie().trim().toUpperCase(Locale.ROOT);
                bySerial.computeIfAbsent(serial, ignored -> new ArrayList<>()).add(disk);
            }
            checkDiskRelationships(disk, findings);
        }
        bySerial.forEach((serial, matching) -> {
            if (matching.size() > 1) {
                String ids = matching.stream().map(disk -> String.valueOf(disk.getId())).sorted().reduce((a, b) -> a + "," + b).orElse("");
                addFinding(findings, "SERIE_DUPLICADA", "CRITICA", "DISCO", ids,
                        "El número de serie aparece en más de un registro",
                        "Serie normalizada=" + serial + "; discos=" + ids);
            }
        });

        Map<Long, List<AsignacionDiscoActual>> byDisk = new LinkedHashMap<>();
        Map<Long, List<AsignacionDiscoActual>> byTray = new LinkedHashMap<>();
        for (AsignacionDiscoActual assignment : asignacionRepository.findAllConRelaciones()) {
            Disco disk = assignment.getDisco();
            long diskId = disk.getId();
            long trayId = assignment.getBandeja().getId();
            byDisk.computeIfAbsent(diskId, ignored -> new ArrayList<>()).add(assignment);
            byTray.computeIfAbsent(trayId, ignored -> new ArrayList<>()).add(assignment);
            String expectedBay = assignment.getBandeja().getPosicion();
            String actualBay = disk.getBahia();
            Long expectedRecorder = assignment.getBandeja().getGrabador().getId();
            Long actualRecorder = disk.getGrabadorActual() == null ? null : disk.getGrabadorActual().getId();
            if (disk.isEliminado() || !disk.isActivo() || isRetired(disk)
                    || !Objects.equals(expectedRecorder, actualRecorder)
                    || !sameText(expectedBay, actualBay)) {
                addFinding(findings, "ASIGNACION_BANDEJA_INCOMPATIBLE", "CRITICA", "DISCO",
                        String.valueOf(diskId), "La asignación actual no coincide con los datos del disco o su estado",
                        "bandeja=" + trayId + "/" + expectedBay + "; grabador esperado=" + expectedRecorder
                                + "; disco=" + actualRecorder + "/" + actualBay + "; activo=" + disk.isActivo()
                                + "; eliminado=" + disk.isEliminado() + "; estado=" + disk.getEstado());
            }
        }
        byDisk.forEach((diskId, assignments) -> {
            if (assignments.size() > 1) {
                addFinding(findings, "DISCO_EN_VARIAS_BANDEJAS", "CRITICA", "DISCO",
                        String.valueOf(diskId), "Un disco tiene más de una asignación actual",
                        "bandejas=" + assignments.stream().map(a -> String.valueOf(a.getBandeja().getId())).sorted().toList());
            }
        });
        byTray.forEach((trayId, assignments) -> {
            if (assignments.size() > 1) {
                addFinding(findings, "BANDEJA_CON_VARIOS_DISCOS", "CRITICA", "BANDEJA",
                        String.valueOf(trayId), "Una bandeja tiene más de un disco asignado",
                        "discos=" + assignments.stream().map(a -> String.valueOf(a.getDisco().getId())).sorted().toList());
            }
        });

        for (Disco disk : disks) {
            if ("ASIGNADO".equalsIgnoreCase(disk.getEtapaCicloVida())
                    && disk.getUnidadActual() == null
                    && disk.getGrabadorActual() == null
                    && isBlank(disk.getUnidadClave())
                    && isBlank(disk.getGrabador())
                    && !disk.isEliminado()) {
                addFinding(findings, "DISCO_ASIGNADO_SIN_UBICACION", "ALTA", "DISCO",
                        String.valueOf(disk.getId()), "El disco está marcado como asignado pero no tiene ubicación confirmada",
                        "etapa=" + disk.getEtapaCicloVida() + "; unidadId=null; grabadorId=null");
            }
            if (isRetired(disk) && (disk.isActivo() || disk.getUnidadActual() != null
                    || disk.getGrabadorActual() != null || byDisk.containsKey(disk.getId()))) {
                addFinding(findings, "DISCO_RETIRADO_EN_OPERACION", "CRITICA", "DISCO",
                        String.valueOf(disk.getId()), "El disco figura retirado o destruido, pero conserva estado activo o una asignación",
                        "estado=" + disk.getEstado() + "; etapa=" + disk.getEtapaCicloVida()
                                + "; activo=" + disk.isActivo() + "; unidadId="
                                + (disk.getUnidadActual() == null ? "null" : disk.getUnidadActual().getId()));
            }
        }

        for (OrdenTrabajo order : ordenRepository.findByEstadoIgnoreCase("Finalizada")) {
            if (order.getFechaCierre() == null || isBlank(order.getResultadoOperativo())) {
                addFinding(findings, "ORDEN_FINALIZADA_INCOMPLETA", "ALTA", "ORDEN_TRABAJO",
                        String.valueOf(order.getId()), "La orden finalizada carece de fecha de cierre o resultado operativo",
                        "fechaCierre=" + order.getFechaCierre() + "; resultado=" + order.getResultadoOperativo());
            }
        }
        return findings;
    }

    private void checkDiskRelationships(Disco disk, Map<String, Finding> findings) {
        if (disk.getUnidadActual() != null && !isBlank(disk.getUnidadClave())
                && !sameText(disk.getUnidadClave(), disk.getUnidadActual().getClave())) {
            addFinding(findings, "UNIDAD_DISCO_DESALINEADA", "ALTA", "DISCO",
                    String.valueOf(disk.getId()), "La unidad asociada y la clave de unidad del disco no coinciden",
                    "unidadId=" + disk.getUnidadActual().getId() + "; claveRelacion="
                            + disk.getUnidadActual().getClave() + "; unidadClave=" + disk.getUnidadClave());
        }
        if (disk.getUnidadActual() != null && disk.getTerminalActual() != null
                && disk.getUnidadActual().getTerminal() != null
                && !Objects.equals(disk.getTerminalActual().getId(), disk.getUnidadActual().getTerminal().getId())) {
            addFinding(findings, "UNIDAD_DISCO_TERMINAL_DESALINEADA", "ALTA", "DISCO",
                    String.valueOf(disk.getId()), "El disco y la unidad asociada pertenecen a terminales distintas",
                    "discoTerminalId=" + disk.getTerminalActual().getId() + "; unidadTerminalId="
                            + disk.getUnidadActual().getTerminal().getId() + "; unidadId="
                            + disk.getUnidadActual().getId());
        }
        if (disk.getTerminalActual() != null && !isBlank(disk.getTerminalNombre())
                && !sameText(disk.getTerminalActual().getNombre(), disk.getTerminalNombre())) {
            addFinding(findings, "TERMINAL_DISCO_DESALINEADA", "MEDIA", "DISCO",
                    String.valueOf(disk.getId()), "La terminal asociada y el nombre de terminal del disco no coinciden",
                    "terminalId=" + disk.getTerminalActual().getId() + "; nombreRelacion="
                            + disk.getTerminalActual().getNombre() + "; terminalNombre=" + disk.getTerminalNombre());
        }
        if (disk.isActivo() && disk.getTerminalActual() != null && !disk.getTerminalActual().isActivo()) {
            addFinding(findings, "DISCO_EN_TERMINAL_INACTIVA", "MEDIA", "DISCO",
                    String.valueOf(disk.getId()), "El disco activo conserva una relación con una terminal inactiva",
                    "terminalId=" + disk.getTerminalActual().getId() + "; terminal="
                            + disk.getTerminalActual().getNombre() + "; discoActivo=" + disk.isActivo());
        }
    }

    private void addFinding(Map<String, Finding> findings, String ruleCode, String severity,
            String entityType, String entityId, String summary, String evidence) {
        String fingerprint = hash(ruleCode + "|" + entityType + "|" + entityId);
        findings.putIfAbsent(fingerprint, new Finding(fingerprint, ruleCode, severity, entityType, entityId, summary, evidence));
    }

    private String hash(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 no está disponible", exception);
        }
    }

    private boolean isRetired(Disco disk) {
        return "Retirado".equalsIgnoreCase(disk.getEstado())
                || "Destruido".equalsIgnoreCase(disk.getEstado())
                || "Retirado".equalsIgnoreCase(disk.getEtapaCicloVida())
                || "Destruido".equalsIgnoreCase(disk.getEtapaCicloVida());
    }

    private boolean sameText(String first, String second) {
        return first != null && second != null && first.trim().equalsIgnoreCase(second.trim());
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private void recordEvent(CasoIntegridad caso, String action, String previous, String next, String user, String note) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("CASO_INTEGRIDAD");
        event.setEntidadId(String.valueOf(caso.getId()));
        event.setAccion(action);
        event.setUsuario(user);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota(note);
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
    }

    private record Finding(String fingerprint, String ruleCode, String severity, String entityType,
            String entityId, String summary, String evidence) { }
}
