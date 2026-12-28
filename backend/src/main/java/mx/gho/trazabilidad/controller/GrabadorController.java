package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.GrabadorRequest;
import mx.gho.trazabilidad.dto.response.GrabadorOpcionResponse;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.GrabadorService;
import mx.gho.trazabilidad.service.TerminalService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/grabadores")
public class GrabadorController {

    private final GrabadorService grabadorService;
    private final TerminalService terminalService;
    private final UnidadRepository unidadRepository;
    private final TerminalAccessService terminalAccessService;

    public GrabadorController(
            GrabadorService grabadorService,
            TerminalService terminalService,
            UnidadRepository unidadRepository,
            TerminalAccessService terminalAccessService) {
        this.grabadorService = grabadorService;
        this.terminalService = terminalService;
        this.unidadRepository = unidadRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Jefe','Coordinador')")
    public List<Grabador> findAll(@RequestParam(required = false) Long terminalId, Authentication authentication) {
        if (hasGlobalReadAccess(authentication)) {
            if (terminalId != null) return grabadorService.findByTerminalId(terminalId);
            return grabadorService.findAll();
        }
        List<Long> assignedTerminalIds = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(terminal -> terminal.getId()).toList();
        if (terminalId != null && !assignedTerminalIds.contains(terminalId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar grabadores de otra terminal.");
        }
        if (terminalId != null) return grabadorService.findByTerminalId(terminalId);
        return assignedTerminalIds.stream()
                .flatMap(id -> grabadorService.findByTerminalId(id).stream())
                .toList();
    }

    @GetMapping("/opciones")
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Jefe','Coordinador')")
    public List<GrabadorOpcionResponse> findOptions(Authentication authentication) {
        List<Grabador> recorders = hasGlobalReadAccess(authentication)
                ? grabadorService.findAll()
                : terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                        .flatMap(terminal -> grabadorService.findByTerminalId(terminal.getId()).stream())
                        .toList();
        return recorders.stream()
                .map(GrabadorOpcionResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Jefe','Coordinador')")
    public Grabador findById(@PathVariable Long id, Authentication authentication) {
        Grabador grabador = grabadorService.findById(id);
        if (grabador == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Grabador no encontrado");
        if (!hasGlobalReadAccess(authentication)) {
            Long recorderTerminalId = grabador.getTerminal() == null
                    ? grabador.getUnidad() == null || grabador.getUnidad().getTerminal() == null
                            ? null : grabador.getUnidad().getTerminal().getId()
                    : grabador.getTerminal().getId();
            if (recorderTerminalId == null || !terminalAccessService.requireUserTerminals(authentication.getName())
                    .stream().anyMatch(terminal -> terminal.getId().equals(recorderTerminalId))) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "No puedes consultar un grabador de otra terminal.");
            }
        }
        return grabador;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public ResponseEntity<Grabador> create(@Valid @RequestBody GrabadorRequest request) {
        Grabador grabador = toEntity(request);
        grabador.setFechaCreacion(LocalDateTime.now());
        Grabador saved = grabadorService.save(grabador);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public Grabador update(@PathVariable Long id, @Valid @RequestBody GrabadorRequest request) {
        Grabador entidad = toEntity(request);
        return grabadorService.update(id, entidad);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        grabadorService.delete(id);
        return ResponseEntity.noContent().build();
    }

    private Grabador toEntity(GrabadorRequest request) {
        Grabador grabador = new Grabador();
        grabador.setTipo(request.tipo());
        grabador.setMarca(request.marca());
        grabador.setModelo(request.modelo());
        grabador.setIp(request.ip());
        grabador.setUbicacion(request.ubicacion());
        grabador.setActivo(request.activo() == null || request.activo());
        grabador.setCapacidadMaxima(request.capacidadMaxima() == null ? 8 : request.capacidadMaxima());

        if (request.terminalId() != null) {
            Terminal terminal = terminalService.findById(request.terminalId());
            if (terminal == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Terminal no encontrada");
            grabador.setTerminal(terminal);
        }

        if (request.unidadId() != null) {
            Unidad unidad = unidadRepository.findById(request.unidadId())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unidad no encontrada"));
            grabador.setUnidad(unidad);
            if (request.terminalId() == null) {
                grabador.setTerminal(unidad.getTerminal());
            }
        }

        return grabador;
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_Administrador"));
    }
}
