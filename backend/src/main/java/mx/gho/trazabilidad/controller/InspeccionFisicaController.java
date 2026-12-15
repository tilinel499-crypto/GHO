package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.InspeccionFisicaRequest;
import mx.gho.trazabilidad.dto.response.InspeccionFisicaResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.InspeccionFisica;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.InspeccionFisicaRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/inspecciones-fisicas")
public class InspeccionFisicaController {
    private final InspeccionFisicaRepository inspectionRepository;
    private final UnidadRepository unitRepository;
    private final DiscoRepository diskRepository;
    private final BandejaRepository trayRepository;
    private final EventoOperativoRepository eventRepository;
    private final TerminalAccessService terminalAccessService;

    public InspeccionFisicaController(InspeccionFisicaRepository inspectionRepository,
            UnidadRepository unitRepository, DiscoRepository diskRepository, BandejaRepository trayRepository,
            EventoOperativoRepository eventRepository, TerminalAccessService terminalAccessService) {
        this.inspectionRepository = inspectionRepository;
        this.unitRepository = unitRepository;
        this.diskRepository = diskRepository;
        this.trayRepository = trayRepository;
        this.eventRepository = eventRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Coordinador','Auxiliar')")
    @Transactional(readOnly = true)
    public List<InspeccionFisicaResponse> findAll(Authentication authentication) {
        List<InspeccionFisica> inspections;
        if (hasRole(authentication, "Administrador") || hasRole(authentication, "Supervisor")) {
            inspections = inspectionRepository.findAllByOrderByFechaCreacionDesc();
        } else if (hasRole(authentication, "Coordinador")) {
            Long terminalId = terminalAccessService.requireUserTerminal(authentication.getName()).getId();
            inspections = inspectionRepository.findByUnidad_Terminal_IdOrderByFechaCreacionDesc(terminalId);
        } else {
            inspections = inspectionRepository.findByAutorIgnoreCaseOrderByFechaCreacionDesc(authentication.getName());
        }
        return inspections.stream().map(InspeccionFisicaResponse::from).toList();
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Auxiliar')")
    @Transactional
    public InspeccionFisicaResponse create(@Valid @RequestBody InspeccionFisicaRequest request,
            Authentication authentication) {
        validateChecklist(request);
        boolean globalAccess = hasRole(authentication, "Administrador");
        var unit = unitRepository.findById(request.unidadId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unidad no encontrada"));
        terminalAccessService.requireUnitAccess(unit, authentication.getName(), globalAccess);

        var disk = request.discoId() == null ? null : diskRepository.findById(request.discoId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
        if (disk != null) terminalAccessService.requireDiskAccess(disk, authentication.getName(), globalAccess);

        var tray = request.bandejaId() == null ? null : trayRepository.buscarPorId(request.bandejaId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Bandeja no encontrada"));
        if (tray != null) {
            if (!tray.isActiva()) throw new ResponseStatusException(HttpStatus.CONFLICT, "La bandeja está inactiva");
            if (tray.getGrabador().getUnidad() == null
                    || !unit.getId().equals(tray.getGrabador().getUnidad().getId())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La bandeja no pertenece a la unidad seleccionada");
            }
            terminalAccessService.requireUnitAccess(tray.getGrabador().getUnidad(), authentication.getName(), globalAccess);
        }

        InspeccionFisica inspection = new InspeccionFisica();
        inspection.setUnidad(unit);
        inspection.setDisco(disk);
        inspection.setBandeja(tray);
        inspection.setAutor(authentication.getName());
        inspection.setEstadoDisco(request.estadoDisco());
        inspection.setEstadoBandeja(request.estadoBandeja());
        inspection.setEstadoConexiones(request.estadoConexiones());
        inspection.setEstadoGrabador(request.estadoGrabador());
        inspection.setEstadoIdentificacion(request.estadoIdentificacion());
        inspection.setObservaciones(normalize(request.observaciones()));
        inspection.setResultado(hasFindings(request) ? "CON_HALLAZGOS" : "SIN_HALLAZGOS");
        inspection.setFechaCreacion(LocalDateTime.now());
        InspeccionFisica saved = inspectionRepository.saveAndFlush(inspection);
        recordEvent(saved, "INSPECCION_FISICA_CREADA", "Resultado: " + saved.getResultado(),
                saved.getObservaciones(), authentication.getName());
        return InspeccionFisicaResponse.from(saved);
    }

    private boolean hasFindings(InspeccionFisicaRequest request) {
        return "OBSERVACION".equals(request.estadoDisco())
                || "OBSERVACION".equals(request.estadoBandeja())
                || "OBSERVACION".equals(request.estadoConexiones())
                || "OBSERVACION".equals(request.estadoGrabador())
                || "OBSERVACION".equals(request.estadoIdentificacion());
    }

    private void validateChecklist(InspeccionFisicaRequest request) {
        if ((request.discoId() == null) != "NO_APLICA".equals(request.estadoDisco())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Marca el estado del disco como No aplica solo cuando no se seleccione un disco.");
        }
        if ((request.bandejaId() == null) != "NO_APLICA".equals(request.estadoBandeja())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Marca el estado de la bandeja como No aplica solo cuando no se seleccione una bandeja.");
        }
        if ("NO_APLICA".equals(request.estadoConexiones()) || "NO_APLICA".equals(request.estadoGrabador())
                || "NO_APLICA".equals(request.estadoIdentificacion())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Conexiones, grabador e identificación deben revisarse como Bien u Observación.");
        }
    }

    private String normalize(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private void recordEvent(InspeccionFisica inspection, String action, String summary, String note, String username) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("INSPECCION_FISICA");
        event.setEntidadId(String.valueOf(inspection.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorNuevo(summary);
        event.setNota(note);
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication != null && authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(("ROLE_" + role)::equals);
    }
}
