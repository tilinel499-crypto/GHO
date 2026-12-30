package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.OperacionDiariaTecnicaRequest;
import mx.gho.trazabilidad.dto.response.OperacionDiariaTecnicaResponse;
import mx.gho.trazabilidad.entity.AsignacionDiscoActual;
import mx.gho.trazabilidad.entity.Bandeja;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.AsignacionDiscoActualRepository;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.OperacionDiariaTecnicaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class OperacionDiariaTecnicaServiceImpl implements OperacionDiariaTecnicaService {
    private static final String OTRA_OBSERVACION = "OTRA";
    private static final List<String> OBSERVACIONES_VALIDAS = List.of(
            "INSTALACION_NORMAL",
            "REEMPLAZO_POR_FALLA",
            "MANTENIMIENTO_PREVENTIVO",
            "MANTENIMIENTO_CORRECTIVO",
            OTRA_OBSERVACION);

    private final OperacionDiariaTecnicaRepository operationRepository;
    private final UnidadRepository unidadRepository;
    private final DiscoRepository discoRepository;
    private final EventoOperativoRepository eventoRepository;
    private final BandejaRepository bandejaRepository;
    private final AsignacionDiscoActualRepository assignmentRepository;
    private final TerminalAccessService terminalAccessService;
    private final OperationalFeedNotifier operationalFeedNotifier;

    public OperacionDiariaTecnicaServiceImpl(
            OperacionDiariaTecnicaRepository operationRepository,
            UnidadRepository unidadRepository,
            DiscoRepository discoRepository,
            EventoOperativoRepository eventoRepository,
            BandejaRepository bandejaRepository,
            AsignacionDiscoActualRepository assignmentRepository,
            TerminalAccessService terminalAccessService,
            OperationalFeedNotifier operationalFeedNotifier) {
        this.operationRepository = operationRepository;
        this.unidadRepository = unidadRepository;
        this.discoRepository = discoRepository;
        this.eventoRepository = eventoRepository;
        this.bandejaRepository = bandejaRepository;
        this.assignmentRepository = assignmentRepository;
        this.terminalAccessService = terminalAccessService;
        this.operationalFeedNotifier = operationalFeedNotifier;
    }

    @Override
    @Transactional(readOnly = true)
    public List<OperacionDiariaTecnicaResponse> findAll(String username, boolean globalAccess) {
        boolean jefe = terminalAccessService.isJefe(username);
        boolean globalQuery = globalAccess && !jefe;
        List<Long> terminalIds = globalQuery ? List.of()
                : terminalAccessService.requireUserTerminals(username).stream()
                        .map(terminal -> terminal.getId()).toList();
        List<OperacionDiariaTecnica> operations;
        if (globalQuery) {
            operations = operationRepository.findAllByOrderByFechaDescIdDesc();
        } else if (jefe) {
            operations = operationRepository.findByUnidadTerminalIdInAndResponsableInOrderByFechaDescIdDesc(
                    terminalIds, terminalAccessService.jefeTeamResponsibleValues(username));
        } else {
            operations = operationRepository.findByUnidadTerminalIdInOrderByFechaDescIdDesc(terminalIds);
        }
        var teamAliases = jefe ? terminalAccessService.jefeTeamAliases(username) : java.util.Set.<String>of();
        return operations.stream()
                .filter(operation -> !jefe
                        || terminalAccessService.isResponsibleForJefeTeam(teamAliases, operation.getResponsable()))
                .map(OperacionDiariaTecnicaResponse::from)
                .toList();
    }

    @Override
    public OperacionDiariaTecnicaResponse create(OperacionDiariaTecnicaRequest request, String username,
            boolean globalAccess) {
        globalAccess = globalAccess && !terminalAccessService.isJefe(username);
        if (request.discoBajaId().equals(request.discoSubeId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco que baja no puede ser el mismo que sube.");
        }
        if (!OBSERVACIONES_VALIDAS.contains(request.observacion())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona una observación válida.");
        }
        String detail = request.detalleObservacion() == null ? null : request.detalleObservacion().trim();
        if (OTRA_OBSERVACION.equals(request.observacion()) && (detail == null || detail.isBlank())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Describe la observación seleccionada como Otra.");
        }
        if (!OTRA_OBSERVACION.equals(request.observacion())) {
            detail = null;
        }

        Unidad unit = unidadRepository.findByIdForUpdate(request.unidadId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El autobús seleccionado no existe."));
        if (!unit.isActivo() || "Inactiva".equalsIgnoreCase(unit.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El autobús está inactivo.");
        }
        terminalAccessService.requireUnitAccess(unit, username, globalAccess);

        Long firstDiskId = Math.min(request.discoBajaId(), request.discoSubeId());
        Long secondDiskId = Math.max(request.discoBajaId(), request.discoSubeId());
        Disco firstDisk = requireLockedDisk(firstDiskId);
        Disco secondDisk = requireLockedDisk(secondDiskId);
        Disco diskDown = request.discoBajaId().equals(firstDiskId) ? firstDisk : secondDisk;
        Disco diskUp = request.discoSubeId().equals(firstDiskId) ? firstDisk : secondDisk;
        boolean diskDownWasAssignedToUnit = isAssignedToUnit(diskDown, unit);

        terminalAccessService.requireDiskAccess(diskDown, username, globalAccess);
        terminalAccessService.requireDiskAccess(diskUp, username, globalAccess);
        ensureUsable(diskDown);
        ensureUsable(diskUp);
        Bandeja tray = resolveTray(request.bandejaCodigoQr(), unit);
        String trayPosition = tray == null ? null : normalizeSlot(tray.getPosicion());
        if (trayPosition != null && ("D1".equals(trayPosition) || "D2".equals(trayPosition))
                && !trayPosition.equalsIgnoreCase(request.posicionDisco())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La posición seleccionada no coincide con la posición registrada de la bandeja.");
        }
        AsignacionDiscoActual trayAssignment = null;
        boolean unitHasTrays = bandejaRepository.existsByGrabador_Unidad_Id(unit.getId());
        if (unitHasTrays && tray == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Esta unidad ya usa bandejas. Escanea o selecciona la bandeja antes de registrar el movimiento.");
        }
        if (tray != null) {
            trayAssignment = assignmentRepository.findByBandejaIdForUpdate(tray.getId()).orElse(null);
            if (trayAssignment != null) {
                if (!trayAssignment.getDisco().getId().equals(diskDown.getId())) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "El disco que baja no coincide con la asignación actual de la bandeja.");
                }
                if (referencesAnotherUnit(diskDown, unit)
                        || diskDown.getGrabadorActual() != null
                                && !tray.getGrabador().getId().equals(diskDown.getGrabadorActual().getId())
                        || hasText(diskDown.getBahia())
                                && !normalizeSlot(diskDown.getBahia()).equalsIgnoreCase(trayPosition)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT,
                            "La ubicación registrada del disco no coincide con la unidad o bandeja seleccionada.");
                }
                requireSameTerminal(diskDown, unit);
            } else {
                validatePhysicalDiskForTray(diskDown, unit, tray, request);
            }
        } else {
            validatePhysicalDiskForUnit(diskDown, unit, request);
        }
        if (diskUp.getUnidadActual() != null || hasText(diskUp.getUnidadClave())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco que sube ya está asignado a una unidad.");
        }
        if (assignmentRepository.existsByDiscoId(diskUp.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco que sube ya está asignado a otra bandeja.");
        }

        String currentDriver = request.chofer().trim();
        if (!currentDriver.equals(unit.getOperadorActual())) {
            String previousDriver = unit.getOperadorActual();
            unit.setOperadorActual(currentDriver);
            unidadRepository.save(unit);
            recordUnitOperatorChange(unit, previousDriver, currentDriver, username);
        }

        LocalDateTime now = LocalDateTime.now();
        String oldDownTerminal = terminalName(diskDown);
        String oldUpTerminal = terminalName(diskUp);
        OperacionDiariaTecnica operation = new OperacionDiariaTecnica();
        operation.setUnidad(unit);
        operation.setBandeja(tray);
        operation.setDiscoBaja(diskDown);
        operation.setDiscoSube(diskUp);
        operation.setPosicionDisco(request.posicionDisco().trim().toUpperCase());
        operation.setPlaca(value(request.placa()).isBlank() ? null : request.placa().trim().toUpperCase());
        operation.setDiscoBajaVerificadoFisicamente(request.confirmacionFisicaDiscoBaja());
        operation.setChofer(request.chofer().trim());
        operation.setDestino(request.destino().trim());
        operation.setUbicacionResguardo(request.ubicacionResguardo().trim());
        operation.setEstadoDiscoBaja(diskDown.getEstado());
        operation.setEstadoDiscoSube(diskUp.getEstado());
        operation.setObservacion(request.observacion());
        operation.setDetalleObservacion(detail);
        operation.setResponsable(username);
        operation.setFecha(now);
        operation = operationRepository.saveAndFlush(operation);

        diskDown.setUnidadActual(null);
        diskDown.setUnidadClave(null);
        diskDown.setUbicacionResguardo(request.ubicacionResguardo().trim());
        diskDown.setGrabadorActual(null);
        diskDown.setGrabador(null);
        diskDown.setBahia(null);
        diskUp.setUnidadActual(unit);
        diskUp.setUnidadClave(unit.getClave());
        diskUp.setUbicacionResguardo(null);
        if (unit.getTerminal() != null) {
            diskUp.setTerminalActual(unit.getTerminal());
            diskUp.setTerminalNombre(unit.getTerminal().getNombre());
        }
        if (tray != null) {
            diskUp.setGrabadorActual(tray.getGrabador());
            diskUp.setGrabador(recorderLabel(tray.getGrabador()));
            diskUp.setBahia(tray.getPosicion());
            if (trayAssignment == null) {
                trayAssignment = new AsignacionDiscoActual();
                trayAssignment.setBandeja(tray);
            }
            trayAssignment.setDisco(diskUp);
            trayAssignment.setFechaAsignacion(now);
            trayAssignment = assignmentRepository.save(trayAssignment);
            tray.setAsignacionActual(trayAssignment);
        }
        discoRepository.saveAll(List.of(diskDown, diskUp));

        String nextTerminal = unit.getTerminal() == null ? null : unit.getTerminal().getNombre();
        recordDiskEvent(diskDown, "DISCO_BAJA_OPERACION_DIARIA", unit, tray, diskUp, request, detail,
                oldDownTerminal, terminalName(diskDown), username, now, diskDownWasAssignedToUnit);
        recordDiskEvent(diskUp, "DISCO_SUBE_OPERACION_DIARIA", unit, tray, diskDown, request, detail,
                oldUpTerminal, nextTerminal, username, now, false);
        eventoRepository.flush();
        operationalFeedNotifier.publishAfterCommit();
        return OperacionDiariaTecnicaResponse.from(operation);
    }

    private Disco requireLockedDisk(Long id) {
        return discoRepository.findByIdAndEliminadoFalseForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Uno de los discos no existe."));
    }

    private Bandeja resolveTray(String trayCode, Unidad unit) {
        if (!hasText(trayCode)) {
            return null;
        }
        Bandeja tray = bandejaRepository.findByCodigoQrForUpdate(trayCode.trim())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No se encontró la bandeja escaneada."));
        if (!tray.isActiva()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La bandeja seleccionada está inactiva.");
        }
        if (tray.getGrabador().getUnidad() == null
                || !unit.getId().equals(tray.getGrabador().getUnidad().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La bandeja escaneada no pertenece al autobús seleccionado.");
        }
        return tray;
    }

    private void ensureUsable(Disco disk) {
        if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado())
                || "Destruido".equalsIgnoreCase(disk.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede operar con un disco inactivo o retirado.");
        }
    }

    private boolean isAssignedToUnit(Disco disk, Unidad unit) {
        if (disk.getUnidadActual() != null) {
            return unit.getId().equals(disk.getUnidadActual().getId());
        }
        return unit.getClave().equalsIgnoreCase(value(disk.getUnidadClave()));
    }

    private void validatePhysicalDiskForUnit(Disco disk, Unidad unit, OperacionDiariaTecnicaRequest request) {
        if (assignmentRepository.existsByDiscoId(disk.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco está asignado a una bandeja. Selecciona la bandeja correspondiente.");
        }
        if (referencesAnotherUnit(disk, unit)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco está asignado a otro autobús.");
        }
        if (!isAssignedToUnit(disk, unit)) {
            requirePhysicalVerification(request);
            if (!isUnassignedFromAssets(disk)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "El disco ya está asociado a otro autobús, grabador o bandeja.");
            }
            requireSameTerminal(disk, unit);
        }
    }

    private void validatePhysicalDiskForTray(
            Disco disk, Unidad unit, Bandeja tray, OperacionDiariaTecnicaRequest request) {
        requirePhysicalVerification(request);
        if (assignmentRepository.existsByDiscoId(disk.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya está asignado a otra bandeja.");
        }
        if (referencesAnotherUnit(disk, unit)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco está asignado a otro autobús.");
        }
        if (!isAssignedToUnit(disk, unit) && !isUnassignedFromAssets(disk)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya está asociado a otro autobús, grabador o bandeja.");
        }
        if (disk.getGrabadorActual() != null
                && !tray.getGrabador().getId().equals(disk.getGrabadorActual().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco ya está asociado a otro grabador.");
        }
        if (hasText(disk.getGrabador()) && disk.getGrabadorActual() == null
                && !disk.getGrabador().equalsIgnoreCase(recorderLabel(tray.getGrabador()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco figura asociado a otro grabador.");
        }
        String recordedPosition = normalizeSlot(disk.getBahia());
        String trayPosition = normalizeSlot(tray.getPosicion());
        if (recordedPosition != null && !recordedPosition.equalsIgnoreCase(trayPosition)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La posición registrada del disco no coincide con la bandeja seleccionada.");
        }
        requireSameTerminal(disk, unit);
    }

    private void requirePhysicalVerification(OperacionDiariaTecnicaRequest request) {
        if (!request.confirmacionFisicaDiscoBaja()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Confirma que verificaste físicamente la serie del disco instalado antes de registrar la operación.");
        }
    }

    private boolean referencesAnotherUnit(Disco disk, Unidad unit) {
        return (disk.getUnidadActual() != null && !unit.getId().equals(disk.getUnidadActual().getId()))
                || (hasText(disk.getUnidadClave())
                        && !unit.getClave().equalsIgnoreCase(disk.getUnidadClave().trim()));
    }

    private boolean isUnassignedFromAssets(Disco disk) {
        return disk.getUnidadActual() == null
                && !hasText(disk.getUnidadClave())
                && disk.getGrabadorActual() == null
                && !hasText(disk.getGrabador())
                && !hasText(disk.getBahia());
    }

    private void requireSameTerminal(Disco disk, Unidad unit) {
        String diskTerminal = terminalName(disk);
        String unitTerminal = unit.getTerminal() == null ? null : unit.getTerminal().getNombre();
        if (!hasText(diskTerminal) || !hasText(unitTerminal)
                || !diskTerminal.trim().equalsIgnoreCase(unitTerminal.trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El disco debe estar registrado en la misma terminal del autobús seleccionado.");
        }
    }

    private void recordDiskEvent(Disco disk, String action, Unidad unit, Bandeja tray, Disco otherDisk,
            OperacionDiariaTecnicaRequest request, String detail, String terminalBefore, String terminalAfter,
            String username, LocalDateTime at, boolean diskWasAssignedToUnit) {
        EventoOperativo event = new EventoOperativo();
        String storageContext = action.startsWith("DISCO_BAJA")
                ? "; resguardo del disco retirado: " + request.ubicacionResguardo().trim()
                : "";
        String physicalVerification = request.confirmacionFisicaDiscoBaja()
                ? "; verificación física de serie confirmada" : "";
        event.setEntidadTipo("DISCO");
        event.setEntidadId(String.valueOf(disk.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(action.startsWith("DISCO_BAJA")
                ? (diskWasAssignedToUnit ? unit.getClave() : value(terminalBefore))
                : null);
        event.setValorNuevo(action.startsWith("DISCO_SUBE") ? unit.getClave() : null);
        event.setNota(String.format(
                "Operación diaria; posición %s; placa: %s; chofer: %s; destino del autobús: %s%s; terminal: %s → %s%s; disco relacionado: %s; observación: %s%s%s",
                request.posicionDisco(), value(request.placa()), request.chofer().trim(), request.destino().trim(),
                storageContext, value(terminalBefore), value(terminalAfter),
                tray == null ? "" : "; bandeja: " + tray.getCodigoQr(), otherDisk.getClave(),
                request.observacion(), detail == null ? "" : " · " + detail, physicalVerification));
        event.setFecha(at);
        eventoRepository.save(event);
    }

    private void recordUnitOperatorChange(Unidad unit, String previousDriver, String currentDriver, String username) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("UNIDAD");
        event.setEntidadId(String.valueOf(unit.getId()));
        event.setAccion("OPERADOR_UNIDAD_ACTUALIZADO");
        event.setUsuario(username);
        event.setValorAnterior(previousDriver);
        event.setValorNuevo(currentDriver);
        event.setNota("Operador actualizado desde el registro de operación técnica.");
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
    }

    private String terminalName(Disco disk) {
        if (disk.getTerminalActual() != null) return disk.getTerminalActual().getNombre();
        if (disk.getUnidadActual() != null && disk.getUnidadActual().getTerminal() != null) {
            return disk.getUnidadActual().getTerminal().getNombre();
        }
        return disk.getTerminalNombre();
    }

    private String normalizeSlot(String position) {
        if (!hasText(position)) return null;
        String normalized = position.trim().toUpperCase();
        return switch (normalized) {
            case "D01" -> "D1";
            case "D02" -> "D2";
            default -> normalized;
        };
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String recorderLabel(Grabador recorder) {
        String label = String.join(" ", recorder.getTipo(), recorder.getMarca(), recorder.getModelo()).trim();
        return label.length() <= 80 ? label : label.substring(0, 80);
    }

    private String value(String value) {
        return value == null ? "" : value.trim();
    }
}
