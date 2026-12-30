package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.IntervencionTecnicaRequest;
import mx.gho.trazabilidad.dto.response.IntervencionTecnicaResponse;
import mx.gho.trazabilidad.entity.Bandeja;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.IntervencionTecnica;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IntervencionTecnicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;

@Service
@Transactional
public class IntervencionTecnicaServiceImpl {
    private final IntervencionTecnicaRepository interventionRepository;
    private final UnidadRepository unidadRepository;
    private final BandejaRepository bandejaRepository;
    private final DiscoRepository discoRepository;
    private final EventoOperativoRepository eventoRepository;
    private final TerminalAccessService terminalAccessService;
    private final OperationalFeedNotifier operationalFeedNotifier;

    public IntervencionTecnicaServiceImpl(IntervencionTecnicaRepository interventionRepository,
            UnidadRepository unidadRepository, BandejaRepository bandejaRepository,
            DiscoRepository discoRepository, EventoOperativoRepository eventoRepository,
            TerminalAccessService terminalAccessService,
            OperationalFeedNotifier operationalFeedNotifier) {
        this.interventionRepository = interventionRepository;
        this.unidadRepository = unidadRepository;
        this.bandejaRepository = bandejaRepository;
        this.discoRepository = discoRepository;
        this.eventoRepository = eventoRepository;
        this.terminalAccessService = terminalAccessService;
        this.operationalFeedNotifier = operationalFeedNotifier;
    }

    @Transactional(readOnly = true)
    public List<IntervencionTecnicaResponse> findAll(String authenticatedUser, boolean technician,
            String technicianFilter, String terminalFilter, Long unitId, Long trayId, Long diskId,
            String activity, String status, LocalDate from, LocalDate through, int page, int size) {
        if (from != null && through != null && from.isAfter(through)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha inicial no puede ser posterior a la fecha final.");
        }
        String effectiveTechnician = technician ? authenticatedUser : clean(technicianFilter);
        LocalDateTime fromDate = from == null ? null : from.atStartOfDay();
        LocalDateTime untilDate = through == null ? null : through.plusDays(1).atStartOfDay();
        return interventionRepository.search(effectiveTechnician, clean(terminalFilter), unitId, trayId,
                        diskId, clean(activity), clean(status), fromDate, untilDate, PageRequest.of(page, size)).stream()
                .map(IntervencionTecnicaResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<IntervencionTecnicaResponse> findAllWithinTerminals(String authenticatedUser, boolean technician,
            String technicianFilter, Collection<String> terminals, Long unitId, Long trayId, Long diskId,
            String activity, String status, LocalDate from, LocalDate through, int page, int size) {
        if (from != null && through != null && from.isAfter(through)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La fecha inicial no puede ser posterior a la fecha final.");
        }
        String effectiveTechnician = technician ? authenticatedUser : clean(technicianFilter);
        LocalDateTime fromDate = from == null ? null : from.atStartOfDay();
        LocalDateTime untilDate = through == null ? null : through.plusDays(1).atStartOfDay();
        return interventionRepository.searchWithinTerminals(effectiveTechnician,
                        terminals.stream().map(name -> name.toLowerCase(java.util.Locale.ROOT)).toList(),
                        unitId, trayId, diskId, clean(activity), clean(status), fromDate, untilDate,
                        PageRequest.of(page, size)).stream()
                .map(IntervencionTecnicaResponse::from)
                .toList();
    }

    public IntervencionTecnicaResponse create(IntervencionTecnicaRequest request, String authenticatedUser,
            boolean globalAccess) {
        Unidad unit = unidadRepository.findById(request.unidadId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unidad no encontrada"));
        if (!unit.isActivo()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad está inactiva");
        }
        terminalAccessService.requireUnitAccess(unit, authenticatedUser, globalAccess);

        if (request.claveSincronizacion() != null && !request.claveSincronizacion().isBlank()) {
            var existing = interventionRepository.findByClaveSincronizacion(request.claveSincronizacion().trim());
            if (existing.isPresent()) {
                return IntervencionTecnicaResponse.from(existing.get());
            }
        }

        IntervencionTecnica intervention = new IntervencionTecnica();
        intervention.setUnidad(unit);
        intervention.setBandeja(resolveBandeja(request.bandejaId(), unit));
        Disco removedDisk = resolveDisk(request.discoRetiradoId());
        Disco installedDisk = resolveDisk(request.discoInstaladoId());
        if (removedDisk != null) terminalAccessService.requireDiskAccess(removedDisk, authenticatedUser, globalAccess);
        if (installedDisk != null) terminalAccessService.requireDiskAccess(installedDisk, authenticatedUser, globalAccess);
        intervention.setDiscoRetirado(removedDisk);
        intervention.setDiscoInstalado(installedDisk);
        intervention.setTecnico(authenticatedUser);
        intervention.setActividad(request.actividad().trim());
        intervention.setMotivo(request.motivo().trim());
        intervention.setObservaciones(blank(request.observaciones()));
        intervention.setResultado(request.resultado().trim());
        intervention.setEstado(request.estado().trim());
        intervention.setFechaInicio(request.fechaInicio());
        intervention.setFechaFin(request.fechaFin());
        intervention.setClaveSincronizacion(hasText(request.claveSincronizacion()) ? request.claveSincronizacion().trim() : null);
        intervention.setFechaSincronizacion(request.claveSincronizacion() == null ? null : LocalDateTime.now());
        intervention = interventionRepository.saveAndFlush(intervention);

        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("INTERVENCION");
        event.setEntidadId(String.valueOf(intervention.getId()));
        event.setAccion("ESTADO_" + intervention.getEstado().toUpperCase().replace(' ', '_'));
        event.setUsuario(authenticatedUser);
        event.setValorAnterior(null);
        event.setValorNuevo(intervention.getEstado());
        event.setNota(intervention.getUnidad().getClave() + " · " + intervention.getActividad()
                + " · " + intervention.getMotivo());
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
        operationalFeedNotifier.publishAfterCommit();
        return IntervencionTecnicaResponse.from(intervention);
    }

    public IntervencionTecnicaResponse updateEstado(Long id, String estado, String resultado,
            LocalDateTime fechaFin, String observaciones, String authenticatedUser, boolean administrator) {
        IntervencionTecnica intervention = interventionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Intervención no encontrada"));
        if (!administrator && !intervention.getTecnico().equalsIgnoreCase(authenticatedUser)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes actualizar tus propias intervenciones.");
        }
        if (!administrator && ("Finalizada".equals(intervention.getEstado())
                || "Cancelada".equals(intervention.getEstado()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Una intervención cerrada no puede modificarse.");
        }
        if ("Finalizada".equals(estado) && fechaFin == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Indica la fecha de finalización de la intervención.");
        }
        String previousStatus = intervention.getEstado();
        intervention.setEstado(estado);
        intervention.setResultado(hasText(resultado) ? resultado.trim() : intervention.getResultado());
        intervention.setFechaFin(fechaFin);
        if (observaciones != null) intervention.setObservaciones(observaciones.trim());
        intervention = interventionRepository.saveAndFlush(intervention);

        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("INTERVENCION");
        event.setEntidadId(String.valueOf(intervention.getId()));
        event.setAccion("ACTUALIZADA");
        event.setUsuario(authenticatedUser);
        event.setValorAnterior(previousStatus);
        event.setValorNuevo(estado);
        event.setNota(hasText(observaciones) ? observaciones.trim() : "Cambio de estado de intervención");
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
        operationalFeedNotifier.publishAfterCommit();
        return IntervencionTecnicaResponse.from(intervention);
    }

    private Bandeja resolveBandeja(Long id, Unidad unit) {
        if (id == null) return null;
        Bandeja tray = bandejaRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bandeja no encontrada"));
        if (tray.getGrabador().getUnidad() == null || !unit.getId().equals(tray.getGrabador().getUnidad().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "La bandeja no pertenece a la unidad");
        }
        return tray;
    }

    private Disco resolveDisk(Long id) {
        if (id == null) return null;
        return discoRepository.findByIdAndEliminadoFalse(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
    }

    private String blank(String value) {
        return hasText(value) ? value.trim() : null;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private String clean(String value) {
        return hasText(value) ? value.trim() : null;
    }
}
