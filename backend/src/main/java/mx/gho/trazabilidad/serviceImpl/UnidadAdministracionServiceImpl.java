package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.UnidadCreateRequest;
import mx.gho.trazabilidad.dto.request.UnidadCapturaRequest;
import mx.gho.trazabilidad.dto.request.UnidadUpdateRequest;
import mx.gho.trazabilidad.dto.response.UnidadOpcionResponse;
import mx.gho.trazabilidad.dto.response.UnidadResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.UnidadAdministracionService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;

@Service
@Transactional
public class UnidadAdministracionServiceImpl implements UnidadAdministracionService {
    private final UnidadRepository unidadRepository;
    private final DiscoRepository discoRepository;
    private final TerminalRepository terminalRepository;
    private final EventoOperativoRepository eventoRepository;
    private final GrabadorRepository grabadorRepository;
    private final TerminalAccessService terminalAccessService;
    private final TerminalDefaultService terminalDefaultService;

    public UnidadAdministracionServiceImpl(
            UnidadRepository unidadRepository,
            DiscoRepository discoRepository,
            TerminalRepository terminalRepository,
            EventoOperativoRepository eventoRepository,
            GrabadorRepository grabadorRepository,
            TerminalAccessService terminalAccessService,
            TerminalDefaultService terminalDefaultService) {
        this.unidadRepository = unidadRepository;
        this.discoRepository = discoRepository;
        this.terminalRepository = terminalRepository;
        this.eventoRepository = eventoRepository;
        this.grabadorRepository = grabadorRepository;
        this.terminalAccessService = terminalAccessService;
        this.terminalDefaultService = terminalDefaultService;
    }

    @Override
    @Transactional(readOnly = true)
    public List<UnidadResponse> findAll(String username, boolean globalAccess) {
        List<Unidad> units = globalAccess
                ? unidadRepository.findAllByOrderByClaveAsc()
                : unidadRepository.findByTerminalIdInOrderByClaveAsc(
                        terminalAccessService.requireUserTerminals(username).stream()
                                .map(Terminal::getId).toList());
        return units.stream()
                .map(UnidadResponse::from)
                .toList();
    }

    @Override
    public UnidadResponse create(UnidadCreateRequest request, String username, boolean globalAccess) {
        String clave = request.clave().trim();
        if (unidadRepository.findByClave(clave).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe una unidad con esa clave.");
        }

        Terminal terminal;
        if (request.terminalId() != null) {
            terminal = resolveActiveTerminal(request.terminalId());
            terminalAccessService.requireDestinationAccess(terminal, username, globalAccess);
        } else {
            terminal = globalAccess
                    ? terminalDefaultService.requireDefaultTerminal()
                    : terminalAccessService.requireUserTerminal(username);
        }

        Unidad unit = new Unidad();
        unit.setClave(clave);
        unit.setNombre(request.nombre().trim());
        unit.setActivo(true);
        unit.setEstado("ACTIVA");
        unit.setFechaCreacion(LocalDateTime.now());
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);
        recordEvent(unit, "UNIDAD_REGISTRADA", null, snapshot(unit), request.motivo(), username);
        eventoRepository.flush();
        return UnidadResponse.from(unit);
    }

    @Override
    public UnidadOpcionResponse createFromCapture(
            UnidadCapturaRequest request, String username, boolean globalAccess) {
        String clave = request.clave().trim().toUpperCase(java.util.Locale.ROOT);
        Unidad existing = unidadRepository.findByClaveIgnoreCaseForUpdate(clave).orElse(null);
        if (existing != null) {
            terminalAccessService.requireUnitAccess(existing, username, globalAccess);
            if (!existing.isActivo()) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "La unidad existe, pero está inactiva.");
            }
            return UnidadOpcionResponse.from(existing);
        }

        Terminal terminal;
        if (request.terminalId() != null) {
            terminal = resolveActiveTerminal(request.terminalId());
            terminalAccessService.requireDestinationAccess(terminal, username, globalAccess);
        } else {
            terminal = globalAccess
                    ? terminalDefaultService.requireDefaultTerminal()
                    : terminalAccessService.requireUserTerminal(username);
        }
        Unidad unit = new Unidad();
        unit.setClave(clave);
        unit.setNombre("Autobús " + clave);
        unit.setEstado("ACTIVA");
        unit.setActivo(true);
        unit.setFechaCreacion(LocalDateTime.now());
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);
        recordEvent(unit, "UNIDAD_REGISTRADA_DESDE_CAPTURA", null, snapshot(unit),
                "Alta rápida durante la captura de una operación técnica.", username);
        eventoRepository.flush();
        return UnidadOpcionResponse.from(unit);
    }

    @Override
    public UnidadResponse update(Long id, UnidadUpdateRequest request, String username, boolean globalAccess) {
        Unidad unit = unidadRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La unidad no existe."));
        terminalAccessService.requireUnitAccess(unit, username, globalAccess);
        Terminal terminal = resolveUpdateTerminal(request.terminalId(), unit.getTerminal());
        terminalAccessService.requireDestinationAccess(terminal, username, globalAccess);
        String before = snapshot(unit);
        boolean wasActive = unit.isActivo();
        boolean terminalChanged = !sameTerminal(unit.getTerminal(), terminal);
        if (terminalChanged && (discoRepository.existsByUnidadActualId(unit.getId())
                || discoRepository.existsByUnidadClaveIgnoreCase(unit.getClave())
                || grabadorRepository.existsByUnidadId(unit.getId()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Desasocia primero los discos y el grabador antes de cambiar la terminal de la unidad.");
        }
        boolean changed = !Objects.equals(unit.getNombre(), request.nombre().trim())
                || terminalChanged
                || wasActive != request.activo();
        if (!changed) {
            return UnidadResponse.from(unit);
        }

        unit.setNombre(request.nombre().trim());
        unit.setActivo(request.activo());
        unit.setEstado(request.activo() ? "ACTIVA" : "INACTIVA");
        unit.setTerminal(terminal);
        unit = unidadRepository.saveAndFlush(unit);
        String action = wasActive == unit.isActivo()
                ? "UNIDAD_ACTUALIZADA"
                : unit.isActivo() ? "UNIDAD_REACTIVADA" : "UNIDAD_DESACTIVADA";
        recordEvent(unit, action, before, snapshot(unit), request.motivo(), username);
        eventoRepository.flush();
        return UnidadResponse.from(unit);
    }

    private Terminal resolveActiveTerminal(Long terminalId) {
        if (terminalId == null) {
            return null;
        }
        Terminal terminal = terminalRepository.findById(terminalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La terminal seleccionada no existe."));
        if (!terminal.isActivo()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede asociar una unidad a una terminal inactiva.");
        }
        return terminal;
    }

    private Terminal resolveUpdateTerminal(Long terminalId, Terminal currentTerminal) {
        if (terminalId == null) {
            return currentTerminal;
        }
        Terminal terminal = terminalRepository.findById(terminalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La terminal seleccionada no existe."));
        boolean unchanged = currentTerminal != null && currentTerminal.getId().equals(terminal.getId());
        if (!terminal.isActivo() && !unchanged) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede asociar una unidad a una terminal inactiva.");
        }
        return terminal;
    }

    private boolean sameTerminal(Terminal first, Terminal second) {
        return first == null ? second == null : second != null && first.getId().equals(second.getId());
    }

    private String snapshot(Unidad unit) {
        String terminal = unit.getTerminal() == null ? "Sin terminal" : unit.getTerminal().getNombre();
        return String.format("%s | %s | Operador: %s | %s | %s",
                unit.getClave(), unit.getNombre(),
                unit.getOperadorActual() == null ? "Sin asignar" : unit.getOperadorActual(),
                terminal, unit.isActivo() ? "ACTIVA" : "INACTIVA");
    }

    private void recordEvent(Unidad unit, String action, String before, String after, String reason, String username) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo("UNIDAD");
        event.setEntidadId(String.valueOf(unit.getId()));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(before);
        event.setValorNuevo(after);
        event.setNota(reason.trim());
        event.setFecha(LocalDateTime.now());
        eventoRepository.save(event);
    }
}
