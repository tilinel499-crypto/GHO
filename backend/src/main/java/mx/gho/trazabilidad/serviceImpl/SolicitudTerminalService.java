package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.OperacionDiariaTecnicaResponse;
import mx.gho.trazabilidad.dto.response.SolicitudTerminalResponse;
import mx.gho.trazabilidad.dto.response.TerminalProfileResponse;
import mx.gho.trazabilidad.dto.response.TerminalResponse;
import mx.gho.trazabilidad.dto.response.UsuarioResponse;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.SolicitudTerminal;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OperacionDiariaTecnicaRepository;
import mx.gho.trazabilidad.repository.SolicitudTerminalRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.RegionRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;

@Service
@Transactional
public class SolicitudTerminalService {
    private final SolicitudTerminalRepository requestRepository;
    private final UsuarioRepository userRepository;
    private final TerminalRepository terminalRepository;
    private final OperacionDiariaTecnicaRepository operationRepository;
    private final EventoOperativoRepository eventRepository;
    private final TerminalAccessService terminalAccessService;
    private final TerminalLogoStorageService logoStorage;
    private final RegionRepository regionRepository;

    public SolicitudTerminalService(
            SolicitudTerminalRepository requestRepository,
            UsuarioRepository userRepository,
            TerminalRepository terminalRepository,
            OperacionDiariaTecnicaRepository operationRepository,
            EventoOperativoRepository eventRepository,
            TerminalAccessService terminalAccessService,
            TerminalLogoStorageService logoStorage,
            RegionRepository regionRepository) {
        this.requestRepository = requestRepository;
        this.userRepository = userRepository;
        this.terminalRepository = terminalRepository;
        this.operationRepository = operationRepository;
        this.eventRepository = eventRepository;
        this.terminalAccessService = terminalAccessService;
        this.logoStorage = logoStorage;
        this.regionRepository = regionRepository;
    }

    @Transactional(readOnly = true)
    public List<SolicitudTerminalResponse> findRequests(String username, boolean administrator) {
        List<SolicitudTerminal> requests = administrator
                ? requestRepository.findAllByOrderByFechaSolicitudDesc()
                : requestRepository.findBySolicitante_UsernameOrderByFechaSolicitudDesc(username);
        return requests.stream().map(SolicitudTerminalResponse::from).toList();
    }

    public SolicitudTerminalResponse createRequest(
            String username, String name, String code, String location, MultipartFile logo) {
        Usuario requester = findUser(username);
        if (requester.getRol() == null || !"Jefe".equals(requester.getRol().getNombre())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo una cuenta Jefe puede solicitar una terminal.");
        }
        if (name == null || name.isBlank() || name.trim().length() > 150) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El nombre de la terminal es obligatorio y no debe superar 150 caracteres.");
        }
        if (location != null && location.trim().length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La ubicación no debe superar 200 caracteres.");
        }

        String normalizedCode = normalizeCode(code);
        if (terminalRepository.existsByCodigoIgnoreCase(normalizedCode)
                || requestRepository.existsByCodigoTerminalIgnoreCaseAndEstado(normalizedCode, "PENDIENTE")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Ya existe una terminal o solicitud pendiente con ese código.");
        }

        SolicitudTerminal request = new SolicitudTerminal();
        request.setSolicitante(requester);
        request.setNombreTerminal(name.trim());
        request.setCodigoTerminal(normalizedCode);
        request.setUbicacion(location == null || location.isBlank() ? null : location.trim());
        request.setLogoPath(logoStorage.store(logo));
        request.setEstado("PENDIENTE");
        request.setFechaSolicitud(LocalDateTime.now());
        request = requestRepository.saveAndFlush(request);
        recordEvent("SOLICITUD_TERMINAL", request.getId(), "TERMINAL_SOLICITADA",
                username, null, request.getNombreTerminal());
        return SolicitudTerminalResponse.from(request);
    }

    public TerminalResponse approve(Long requestId, Long regionId, String reviewer) {
        SolicitudTerminal request = requestRepository.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "La solicitud de terminal no existe."));
        requirePending(request);
        if (terminalRepository.existsByCodigoIgnoreCase(request.getCodigoTerminal())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "El código ya fue utilizado por otra terminal; rechaza la solicitud o solicita un código nuevo.");
        }
        Region region = regionRepository.findById(regionId)
                .filter(Region::isActiva)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "Selecciona una región activa para la terminal."));

        Terminal terminal = new Terminal();
        terminal.setNombre(request.getNombreTerminal());
        terminal.setCodigo(request.getCodigoTerminal());
        terminal.setUbicacion(request.getUbicacion());
        terminal.setRegion(region);
        terminal.setLogoPath(request.getLogoPath());
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(LocalDateTime.now());
        terminal = terminalRepository.saveAndFlush(terminal);

        Usuario manager = userRepository.findById(request.getSolicitante().getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "La cuenta del Jefe solicitante ya no existe."));
        manager.getTerminalesACargo().add(terminal);
        userRepository.save(manager);

        request.setEstado("APROBADA");
        request.setTerminalAprobada(terminal);
        request.setRevisadaPor(reviewer);
        request.setFechaRevision(LocalDateTime.now());
        requestRepository.save(request);
        recordEvent("TERMINAL", terminal.getId(), "TERMINAL_APROBADA",
                reviewer, null, terminal.getNombre() + " · Región: " + region.getNombre()
                        + " · Jefe: " + manager.getUsername());
        return TerminalResponse.from(terminal);
    }

    public SolicitudTerminalResponse reject(Long requestId, String reviewer, String reason) {
        SolicitudTerminal request = requestRepository.findByIdForUpdate(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "La solicitud de terminal no existe."));
        requirePending(request);
        request.setEstado("RECHAZADA");
        request.setRevisadaPor(reviewer);
        request.setFechaRevision(LocalDateTime.now());
        request.setMotivoRevision(reason.trim());
        request = requestRepository.save(request);
        recordEvent("SOLICITUD_TERMINAL", request.getId(), "TERMINAL_RECHAZADA",
                reviewer, "PENDIENTE", reason.trim());
        return SolicitudTerminalResponse.from(request);
    }

    @Transactional(readOnly = true)
    public TerminalProfileResponse profile(Long terminalId, String username, boolean administrator) {
        Terminal terminal = terminalRepository.findById(terminalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada."));
        if (!administrator && !terminalAccessService.hasTerminalAccess(username, terminal)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar el perfil de una terminal fuera de tu alcance.");
        }

        LinkedHashMap<Long, Usuario> staff = new LinkedHashMap<>();
        if (!administrator && terminalAccessService.isJefe(username)) {
            terminalAccessService.requireJefeTeam(username).stream()
                    .filter(user -> user.getTerminal() != null && terminalId.equals(user.getTerminal().getId()))
                    .forEach(user -> staff.put(user.getId(), user));
        } else {
            userRepository.findAllByTerminal_IdOrderByNombreAsc(terminalId)
                    .forEach(user -> staff.put(user.getId(), user));
            userRepository.findAllByTerminalesACargo_IdOrderByNombreAsc(terminalId)
                    .forEach(user -> staff.put(user.getId(), user));
        }

        boolean chiefScope = !administrator && terminalAccessService.isJefe(username);
        List<OperacionDiariaTecnicaResponse> activities = (chiefScope
                ? operationRepository.findTop50ByUnidadTerminalIdInAndResponsableInOrderByFechaDescIdDesc(
                        List.of(terminalId), terminalAccessService.jefeTeamResponsibleValues(username))
                : operationRepository.findTop50ByUnidadTerminalIdInOrderByFechaDescIdDesc(List.of(terminalId))).stream()
                .map(OperacionDiariaTecnicaResponse::from)
                .toList();
        return new TerminalProfileResponse(
                TerminalResponse.from(terminal),
                staff.values().stream().map(UsuarioResponse::from).toList(),
                activities);
    }

    @Transactional(readOnly = true)
    public Resource loadTerminalLogo(Long terminalId, String username, boolean administrator) {
        Terminal terminal = terminalRepository.findById(terminalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada."));
        if (!administrator && !terminalAccessService.hasTerminalAccess(username, terminal)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar una terminal fuera de tu alcance.");
        }
        return logoStorage.load(terminal.getLogoPath());
    }

    @Transactional(readOnly = true)
    public Resource loadRequestLogo(Long requestId, String username, boolean administrator) {
        SolicitudTerminal request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "La solicitud de terminal no existe."));
        if (!administrator && !request.getSolicitante().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar la imagen de una solicitud ajena.");
        }
        return logoStorage.load(request.getLogoPath());
    }

    @Transactional(readOnly = true)
    public String logoContentType(String fileName) {
        return logoStorage.contentType(fileName);
    }

    @Transactional(readOnly = true)
    public String terminalLogoFileName(Long terminalId) {
        return terminalRepository.findById(terminalId)
                .map(Terminal::getLogoPath)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada."));
    }

    @Transactional(readOnly = true)
    public String requestLogoFileName(Long requestId, String username, boolean administrator) {
        SolicitudTerminal request = requestRepository.findById(requestId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "La solicitud de terminal no existe."));
        if (!administrator && !request.getSolicitante().getUsername().equals(username)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar la imagen de una solicitud ajena.");
        }
        return request.getLogoPath();
    }

    private Usuario findUser(String username) {
        return userRepository.findByUsername(username)
                .filter(Usuario::isActivo)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "No se pudo validar la cuenta que realiza la solicitud."));
    }

    private String normalizeCode(String code) {
        if (code == null || !code.trim().matches("[A-Za-z0-9]{2,10}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El código de terminal debe tener de 2 a 10 letras o números.");
        }
        return code.trim().toUpperCase(Locale.ROOT);
    }

    private void requirePending(SolicitudTerminal request) {
        if (!"PENDIENTE".equals(request.getEstado())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La solicitud ya fue revisada y no puede modificarse.");
        }
    }

    private void recordEvent(String type, Long id, String action, String username, String before, String after) {
        EventoOperativo event = new EventoOperativo();
        event.setEntidadTipo(type);
        event.setEntidadId(String.valueOf(id));
        event.setAccion(action);
        event.setUsuario(username);
        event.setValorAnterior(before);
        event.setValorNuevo(after);
        event.setFecha(LocalDateTime.now());
        eventRepository.save(event);
    }
}
