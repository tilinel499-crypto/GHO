package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.BandejaRequest;
import mx.gho.trazabilidad.dto.request.ConciliarAsignacionBandejaRequest;
import mx.gho.trazabilidad.dto.response.BandejaResponse;
import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.Bandeja;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.BandejaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;

@Service
public class BandejaServiceImpl implements BandejaService {

    private final BandejaRepository bandejaRepository;
    private final AsignacionDiscoActualRepository asignacionRepository;
    private final DiscoRepository discoRepository;
    private final EventoOperativoRepository eventoRepository;
    private final GrabadorRepository grabadorRepository;
    private final TerminalRepository terminalRepository;
    private final UnidadRepository unidadRepository;
    private final TerminalAccessService terminalAccessService;

    public BandejaServiceImpl(
            BandejaRepository bandejaRepository,
            AsignacionDiscoActualRepository asignacionRepository,
            DiscoRepository discoRepository,
            EventoOperativoRepository eventoRepository,
            GrabadorRepository grabadorRepository,
            TerminalRepository terminalRepository,
            UnidadRepository unidadRepository,
            TerminalAccessService terminalAccessService) {
        this.bandejaRepository = bandejaRepository;
        this.asignacionRepository = asignacionRepository;
        this.discoRepository = discoRepository;
        this.eventoRepository = eventoRepository;
        this.grabadorRepository = grabadorRepository;
        this.terminalRepository = terminalRepository;
        this.unidadRepository = unidadRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<BandejaResponse> findAll(Long grabadorId) {
        return bandejaRepository.buscarCatalogo(grabadorId).stream()
                .map(BandejaResponse::from)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public BandejaResponse findById(Long id) {
        Bandeja bandeja = bandejaRepository.buscarPorId(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bandeja no encontrada"));
        return BandejaResponse.from(bandeja);
    }

    @Override
    @Transactional
    public BandejaResponse create(BandejaRequest request, String username, boolean globalAccess) {
        Grabador grabador = grabadorRepository.findByIdForUpdate(request.grabadorId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grabador no encontrado"));
        terminalAccessService.requireRecorderAccess(grabador, username, globalAccess);
        Unidad unidadRelacionada = grabador.getUnidad();
        if (unidadRelacionada == null || grabador.getTerminal() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Asigna el grabador a una unidad del mismo terminal antes de registrar bandejas.");
        }
        Unidad unidad = unidadRepository.findByIdForUpdate(unidadRelacionada.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "La unidad asociada ya no existe."));
        Terminal terminal = terminalRepository.findByIdForUpdate(grabador.getTerminal().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "El terminal asociado ya no existe."));
        if (unidad.getTerminal() == null || !unidad.getTerminal().getId().equals(terminal.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Asigna el grabador a una unidad del mismo terminal antes de registrar bandejas.");
        }
        if (terminal.getCodigo() == null || terminal.getCodigo().isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Configura primero el código estable del terminal.");
        }

        String posicion = request.posicion().trim().toUpperCase(Locale.ROOT);
        int numeroPosicion = Integer.parseInt(posicion.substring(1));
        int capacidad = grabador.getCapacidadMaxima() == null ? 8 : grabador.getCapacidadMaxima();
        if (numeroPosicion > capacidad) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La posición supera la capacidad configurada del grabador.");
        }
        if (bandejaRepository.existsByGrabadorIdAndPosicion(grabador.getId(), posicion)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La posición ya está registrada.");
        }

        String claveUnidad = unidad.getClave().trim().toUpperCase(Locale.ROOT);
        if (!claveUnidad.matches("[A-Z0-9]+(?:-[A-Z0-9]+)*")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La clave de unidad debe usar letras, números y guiones para formar el QR.");
        }
        String codigoQr = terminal.getCodigo().trim().toUpperCase(Locale.ROOT) + "-" + claveUnidad + "-" + posicion;
        if (bandejaRepository.findByCodigoQr(codigoQr).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El código QR de bandeja ya existe.");
        }

        Bandeja bandeja = new Bandeja();
        bandeja.setGrabador(grabador);
        bandeja.setPosicion(posicion);
        bandeja.setCodigoQr(codigoQr);
        bandeja.setFechaCreacion(LocalDateTime.now());
        return BandejaResponse.from(bandejaRepository.saveAndFlush(bandeja));
    }

    @Override
    @Transactional
    public BandejaResponse reconcileAssignment(
            Long id, ConciliarAsignacionBandejaRequest request, String username, boolean globalAccess) {
        Bandeja initialTray = bandejaRepository.buscarPorId(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bandeja no encontrada"));
        Unidad initialUnit = initialTray.getGrabador().getUnidad();
        if (initialUnit == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La bandeja no está vinculada a una unidad; corrige primero el catálogo del grabador.");
        }

        Unidad unit = unidadRepository.findByIdForUpdate(initialUnit.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "La unidad asociada ya no existe."));
        terminalAccessService.requireUnitAccess(unit, username, globalAccess);
        Disco disk = discoRepository.findByIdAndEliminadoFalseForUpdate(request.discoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
        terminalAccessService.requireDiskAccess(disk, username, globalAccess);
        Bandeja tray = bandejaRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bandeja no encontrada"));
        Grabador recorder = tray.getGrabador();
        if (recorder.getUnidad() == null || !unit.getId().equals(recorder.getUnidad().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La unidad de la bandeja cambió durante la conciliación; actualiza el catálogo e inténtalo de nuevo.");
        }
        if (!tray.isActiva() || !unit.isActivo() || "Inactiva".equalsIgnoreCase(unit.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Solo se pueden conciliar bandejas y unidades activas.");
        }
        if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado())
                || "Destruido".equalsIgnoreCase(disk.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede asignar un disco inactivo, retirado o destruido.");
        }
        if (asignacionRepository.findByBandejaIdForUpdate(id).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La bandeja ya tiene una asignación actual; no se puede reemplazar mediante conciliación.");
        }
        if (asignacionRepository.findByDiscoIdForUpdate(disk.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya está asignado a otra bandeja.");
        }

        boolean matchesUnitId = disk.getUnidadActual() != null
                && unit.getId().equals(disk.getUnidadActual().getId());
        boolean matchesUnitKey = disk.getUnidadClave() != null
                && unit.getClave().equalsIgnoreCase(disk.getUnidadClave().trim());
        if (!matchesUnitId && !matchesUnitKey) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco no figura asignado a esta unidad. Verifica sus datos antes de conciliarlo.");
        }
        if (disk.getUnidadActual() != null && !matchesUnitId
                || disk.getUnidadClave() != null && !disk.getUnidadClave().isBlank() && !matchesUnitKey) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La unidad del disco y su relación física no coinciden; corrige la ficha antes de conciliar.");
        }
        if (disk.getGrabadorActual() != null && !recorder.getId().equals(disk.getGrabadorActual().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya está asociado a otro grabador; revisa su ubicación antes de conciliar.");
        }
        if (disk.getGrabadorActual() != null && disk.getBahia() != null
                && !disk.getBahia().equalsIgnoreCase(tray.getPosicion())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La bahía registrada en la ficha no coincide con esta bandeja.");
        }

        String actor = username == null ? "" : username.trim();
        if (actor.isBlank() || actor.length() > 100) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,
                    "No se pudo identificar al usuario que concilia la asignación.");
        }
        String reason = request.motivo() == null ? "" : request.motivo().trim();
        if (reason.length() < 5) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Describe el motivo de la conciliación con al menos cinco caracteres.");
        }

        String previousLocation = "unidad=" + value(disk.getUnidadClave())
                + "; grabador=" + value(disk.getGrabador()) + "; bahía=" + value(disk.getBahia());
        LocalDateTime now = LocalDateTime.now();
        disk.setUnidadActual(unit);
        disk.setUnidadClave(unit.getClave());
        disk.setTerminalActual(unit.getTerminal());
        disk.setTerminalNombre(unit.getTerminal() == null ? null : unit.getTerminal().getNombre());
        disk.setGrabadorActual(recorder);
        disk.setGrabador(recorderLabel(recorder));
        disk.setBahia(tray.getPosicion());
        discoRepository.save(disk);

        AsignacionDiscoActual assignment = new AsignacionDiscoActual();
        assignment.setBandeja(tray);
        assignment.setDisco(disk);
        assignment.setFechaAsignacion(now);
        assignment = asignacionRepository.saveAndFlush(assignment);
        tray.setAsignacionActual(assignment);

        String nextLocation = "unidad=" + unit.getClave() + "; grabador=" + recorderLabel(recorder)
                + "; bahía=" + tray.getPosicion();
        recordReconciliationEvent("BANDEJA", String.valueOf(tray.getId()), "ASIGNACION_CONCILIADA",
                "Sin asignación", disk.getClave(), reason, actor, now);
        recordReconciliationEvent("DISCO", String.valueOf(disk.getId()), "UBICACION_CONCILIADA",
                previousLocation, nextLocation, reason, actor, now);
        eventoRepository.flush();
        return BandejaResponse.from(tray);
    }

    private void recordReconciliationEvent(String entityType, String entityId, String action,
            String previous, String next, String reason, String username, LocalDateTime timestamp) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo(entityType);
        event.setEntidadId(entityId);
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(previous);
        event.setValorNuevo(next);
        event.setNota("Verificación física confirmada. Motivo: " + reason);
        event.setFecha(timestamp);
        eventoRepository.save(event);
    }

    private String recorderLabel(Grabador recorder) {
        String label = String.join(" ", value(recorder.getTipo()), value(recorder.getMarca()),
                value(recorder.getModelo())).trim();
        return label.length() <= 80 ? label : label.substring(0, 80);
    }

    private String value(String text) {
        return text == null ? "" : text.trim();
    }
}
