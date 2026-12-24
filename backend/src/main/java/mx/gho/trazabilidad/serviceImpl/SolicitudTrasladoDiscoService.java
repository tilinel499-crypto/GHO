package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.DecisionTrasladoDiscoRequest;
import mx.gho.trazabilidad.dto.request.SolicitudTrasladoDiscoRequest;
import mx.gho.trazabilidad.dto.response.SolicitudTrasladoDiscoResponse;
import mx.gho.trazabilidad.dto.response.TerminalDestinoTrasladoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.MovimientoActivo;
import mx.gho.trazabilidad.entity.SolicitudTrasladoDisco;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.MovimientoActivoRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.repository.SolicitudTrasladoDiscoRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class SolicitudTrasladoDiscoService {
    private final SolicitudTrasladoDiscoRepository requestRepository;
    private final DiscoRepository discoRepository;
    private final TerminalRepository terminalRepository;
    private final UnidadRepository unidadRepository;
    private final MovimientoActivoRepository movementRepository;
    private final EventoOperativoRepository eventRepository;
    private final ReservaInventarioRepository reservationRepository;
    private final UsuarioRepository usuarioRepository;
    private final TerminalAccessService terminalAccessService;

    public SolicitudTrasladoDiscoService(
            SolicitudTrasladoDiscoRepository requestRepository,
            DiscoRepository discoRepository,
            TerminalRepository terminalRepository,
            UnidadRepository unidadRepository,
            MovimientoActivoRepository movementRepository,
            EventoOperativoRepository eventRepository,
            ReservaInventarioRepository reservationRepository,
            UsuarioRepository usuarioRepository,
            TerminalAccessService terminalAccessService) {
        this.requestRepository = requestRepository;
        this.discoRepository = discoRepository;
        this.terminalRepository = terminalRepository;
        this.unidadRepository = unidadRepository;
        this.movementRepository = movementRepository;
        this.eventRepository = eventRepository;
        this.reservationRepository = reservationRepository;
        this.usuarioRepository = usuarioRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @Transactional(readOnly = true)
    public List<SolicitudTrasladoDiscoResponse> findAll(String username, boolean globalAccess) {
        List<SolicitudTrasladoDisco> requests;
        if (globalAccess) {
            requests = requestRepository.findAllByOrderByFechaSolicitudDesc();
        } else {
            var user = usuarioRepository.findByUsername(username)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "Cuenta no reconocida."));
            if (!user.isActivo()) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "La cuenta está inactiva.");
            }
            if (user.getRol() != null && "Coordinador".equals(user.getRol().getNombre())) {
                Terminal terminal = user.getTerminal();
                if (terminal == null) {
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                            "El coordinador necesita una terminal asignada para revisar traslados.");
                }
                requests = requestRepository.findByTerminalDestino_IdOrderByFechaSolicitudDesc(terminal.getId());
            } else {
                requests = requestRepository.findBySolicitadoPorOrderByFechaSolicitudDesc(username);
            }
        }
        return requests.stream().map(SolicitudTrasladoDiscoResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<TerminalDestinoTrasladoResponse> findTerminalDestinations() {
        return terminalRepository.findByActivoTrue().stream()
                .filter(terminal -> terminal.getRegion() != null && terminal.getRegion().isActiva())
                .map(TerminalDestinoTrasladoResponse::from)
                .toList();
    }

    public SolicitudTrasladoDiscoResponse create(SolicitudTrasladoDiscoRequest request, String username,
            boolean globalAccess) {
        Disco disk = discoRepository.findByIdForUpdate(request.discoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado."));
        terminalAccessService.requireDiskAccess(disk, username, globalAccess);
        ensureUsable(disk);
        if (reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Libera la reserva del disco antes de solicitar el traslado.");
        }

        Terminal source = currentTerminal(disk);
        if (source == null || source.getRegion() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Asigna una región a la terminal de origen antes de solicitar un traslado interregional.");
        }
        Terminal destination = terminalRepository.findByIdForUpdate(request.terminalDestinoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La terminal destino no existe."));
        if (!destination.isActivo()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La terminal destino está inactiva.");
        }
        if (destination.getRegion() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Asigna una región a la terminal destino antes de solicitar el traslado.");
        }
        if (source.getRegion().getId().equals(destination.getRegion().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El traslado es dentro de la misma región; registra un movimiento normal.");
        }
        if (source.getId().equals(destination.getId())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La terminal origen y destino no pueden ser iguales.");
        }
        if (requestRepository.existsByDisco_IdAndEstado(disk.getId(), "PENDIENTE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya tiene un traslado pendiente de autorización.");
        }

        Unidad destinationUnit = null;
        if (request.unidadDestinoId() != null) {
            destinationUnit = unidadRepository.findById(request.unidadDestinoId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La unidad destino no existe."));
            if (!destinationUnit.isActivo() || destinationUnit.getTerminal() == null
                    || !destination.getId().equals(destinationUnit.getTerminal().getId())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "La unidad destino debe estar activa y pertenecer a la terminal seleccionada.");
            }
        }

        SolicitudTrasladoDisco transfer = new SolicitudTrasladoDisco();
        transfer.setDisco(disk);
        transfer.setTerminalOrigen(source);
        transfer.setTerminalDestino(destination);
        transfer.setUnidadDestino(destinationUnit);
        transfer.setDvrDestino(blankToNull(request.dvrDestino()));
        transfer.setRackDestino(blankToNull(request.rackDestino()));
        transfer.setBahiaDestino(blankToNull(request.bahiaDestino()));
        transfer.setMotivo(request.motivo().trim());
        transfer.setSolicitadoPor(username);
        transfer.setFechaSolicitud(LocalDateTime.now());
        transfer = requestRepository.saveAndFlush(transfer);
        recordEvent(disk, "TRASLADO_INTERREGIONAL_SOLICITADO", username,
                source.getNombre(), destination.getNombre(), "Solicitud #" + transfer.getId() + " · " + transfer.getMotivo());
        return SolicitudTrasladoDiscoResponse.from(transfer);
    }

    public SolicitudTrasladoDiscoResponse decide(Long requestId, DecisionTrasladoDiscoRequest decision,
            String username) {
        var coordinator = usuarioRepository.findByUsername(username)
                .filter(user -> user.isActivo() && user.getRol() != null
                        && "Coordinador".equals(user.getRol().getNombre()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Solo el coordinador de la terminal destino puede resolver este traslado."));
        SolicitudTrasladoDisco transfer = requestRepository.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud de traslado no encontrada."));
        if (coordinator.getTerminal() == null
                || !coordinator.getTerminal().getId().equals(transfer.getTerminalDestino().getId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo el coordinador de la terminal destino puede resolver este traslado.");
        }
        if (!"PENDIENTE".equals(transfer.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La solicitud ya fue resuelta.");
        }

        String decisionName = decision.decision().trim().toUpperCase(Locale.ROOT);
        String note = blankToNull(decision.nota());
        if ("RECHAZAR".equals(decisionName) && note == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica el motivo del rechazo.");
        }
        if ("APROBAR".equals(decisionName)) {
            applyApprovedTransfer(transfer, username);
            transfer.setEstado("APROBADA");
        } else {
            transfer.setEstado("RECHAZADA");
            recordEvent(transfer.getDisco(), "TRASLADO_INTERREGIONAL_RECHAZADO", username,
                    transfer.getTerminalOrigen().getNombre(), transfer.getTerminalDestino().getNombre(),
                    "Solicitud #" + transfer.getId() + " · " + note);
        }
        transfer.setRevisadoPor(username);
        transfer.setFechaRevision(LocalDateTime.now());
        transfer.setNotaRevision(note);
        return SolicitudTrasladoDiscoResponse.from(requestRepository.save(transfer));
    }

    private void applyApprovedTransfer(SolicitudTrasladoDisco transfer, String coordinator) {
        Disco disk = discoRepository.findByIdForUpdate(transfer.getDisco().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado."));
        ensureUsable(disk);
        Terminal current = currentTerminal(disk);
        if (current == null || !current.getId().equals(transfer.getTerminalOrigen().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La ubicación del disco cambió; cancela esta solicitud y registra un nuevo traslado.");
        }
        if (reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco tiene una reserva activa y no puede recibirse todavía.");
        }
        Terminal destination = transfer.getTerminalDestino();
        Unidad destinationUnit = transfer.getUnidadDestino();
        if (destinationUnit != null && (!destinationUnit.isActivo() || destinationUnit.getTerminal() == null
                || !destination.getId().equals(destinationUnit.getTerminal().getId()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad destino ya no está disponible.");
        }
        String bay = transfer.getBahiaDestino();
        if (hasText(bay)) {
            boolean occupied = discoRepository.findByActivoTrueAndEliminadoFalse().stream()
                    .filter(existing -> !existing.getId().equals(disk.getId()))
                    .filter(existing -> !"Retirado".equalsIgnoreCase(existing.getEstado())
                            && !"Destruido".equalsIgnoreCase(existing.getEstado()))
                    .anyMatch(existing -> equalsIgnoreCase(existing.getTerminalNombre(), destination.getNombre())
                            && equalsIgnoreCase(existing.getGrabador(), transfer.getDvrDestino())
                            && equalsIgnoreCase(existing.getBahia(), bay));
            if (occupied) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "La bahía destino ya está ocupada.");
            }
        }

        String before = location(disk.getUnidadClave(), current.getNombre(), disk.getGrabador(), disk.getRack(), disk.getBahia());
        String after = location(destinationUnit == null ? null : destinationUnit.getClave(), destination.getNombre(),
                transfer.getDvrDestino(), transfer.getRackDestino(), bay);
        MovimientoActivo movement = new MovimientoActivo();
        movement.setDisco(disk);
        movement.setUnidad(destinationUnit);
        movement.setTipo("TRASLADO");
        movement.setAntes(before);
        movement.setDespues(after);
        movement.setResponsable(transfer.getSolicitadoPor());
        movement.setMotivo(transfer.getMotivo());
        movement.setFecha(LocalDate.now());
        movement = movementRepository.saveAndFlush(movement);

        disk.setTerminalActual(destination);
        disk.setTerminalNombre(destination.getNombre());
        disk.setUnidadActual(destinationUnit);
        disk.setUnidadClave(destinationUnit == null ? null : destinationUnit.getClave());
        disk.setGrabadorActual(null);
        disk.setGrabador(transfer.getDvrDestino());
        disk.setRack(transfer.getRackDestino());
        disk.setBahia(bay);
        disk.setUbicacionResguardo(null);
        if (!"Asignado".equalsIgnoreCase(disk.getEtapaCicloVida())) {
            disk.setEtapaCicloVida("Asignado");
            disk.setFechaInicioEtapa(LocalDateTime.now());
        }
        discoRepository.save(disk);

        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("DISCO");
        event.setEntidadId(String.valueOf(disk.getId()));
        event.setAccion("TRASLADO_INTERREGIONAL_APROBADO");
        event.setUsuario(coordinator);
        event.setValorAnterior(before);
        event.setValorNuevo(after);
        event.setNota("Solicitud #" + transfer.getId() + " · solicitado por " + transfer.getSolicitadoPor()
                + " · " + transfer.getMotivo());
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
        transfer.setMovimiento(movement);
    }

    private Terminal currentTerminal(Disco disk) {
        if (disk.getTerminalActual() != null) return disk.getTerminalActual();
        if (disk.getUnidadActual() != null && disk.getUnidadActual().getTerminal() != null) {
            return disk.getUnidadActual().getTerminal();
        }
        if (hasText(disk.getUnidadClave())) {
            var unit = unidadRepository.findByClave(disk.getUnidadClave()).orElse(null);
            if (unit != null && unit.getTerminal() != null) return unit.getTerminal();
        }
        return hasText(disk.getTerminalNombre())
                ? terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(disk.getTerminalNombre().trim()).orElse(null)
                : null;
    }

    private void ensureUsable(Disco disk) {
        if (!disk.isActivo() || disk.isEliminado() || "Retirado".equalsIgnoreCase(disk.getEstado())
                || "Destruido".equalsIgnoreCase(disk.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede trasladar un disco retirado o inactivo.");
        }
    }

    private String location(String unit, String terminal, String recorder, String rack, String bay) {
        return String.join(" / ", List.of(value(unit), value(terminal), value(recorder), value(rack), value(bay)));
    }

    private String value(String value) { return hasText(value) ? value.trim() : "—"; }
    private String blankToNull(String value) { return hasText(value) ? value.trim() : null; }
    private boolean hasText(String value) { return value != null && !value.isBlank(); }
    private boolean equalsIgnoreCase(String first, String second) {
        return first != null && second != null && first.equalsIgnoreCase(second);
    }

    private void recordEvent(Disco disk, String action, String username, String before, String after, String note) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("DISCO");
        event.setEntidadId(String.valueOf(disk.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(before);
        event.setValorNuevo(after);
        event.setNota(note);
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }
}
