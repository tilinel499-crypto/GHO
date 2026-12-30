package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import mx.gho.trazabilidad.dto.request.CambioEstadoRequest;
import mx.gho.trazabilidad.dto.response.TerminalResponse;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.service.TerminalService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
@RequestMapping("/api/terminales")
public class TerminalController {

    private final TerminalService terminalService;
    private final TerminalAccessService terminalAccessService;

    public TerminalController(TerminalService terminalService, TerminalAccessService terminalAccessService) {
        this.terminalService = terminalService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico','Auxiliar','Consulta','Gerente')")
    public List<TerminalResponse> findAll(@RequestParam(required = false) String estado, Authentication authentication) {
        List<Terminal> terminals = estado == null ? terminalService.findAll() : terminalService.findByEstado(estado);
        return accessibleTerminals(terminals, authentication).stream().map(TerminalResponse::from).toList();
    }

    @GetMapping("/opciones")
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyRole('Administrador','Jefe','Coordinador','Supervisor','Tecnico','Auxiliar','Consulta','Gerente')")
    public List<TerminalResponse> findOptions(Authentication authentication) {
        return accessibleTerminals(terminalService.findAll(), authentication).stream()
                .map(TerminalResponse::from)
                .toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Gerente')")
    public TerminalResponse findById(@PathVariable Long id, Authentication authentication) {
        Terminal terminal = terminalService.findById(id);
        if (terminal == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada");
        }
        requireTerminalAccess(terminal, authentication);
        return TerminalResponse.from(terminal);
    }

    @PostMapping
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<TerminalResponse> create(@Valid @RequestBody Terminal terminal) {
        terminal.setFechaCreacion(LocalDateTime.now());
        Terminal saved = terminalService.save(terminal);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
        return ResponseEntity.created(location).body(TerminalResponse.from(saved));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public TerminalResponse update(@PathVariable Long id, @Valid @RequestBody Terminal terminal) {
        return TerminalResponse.from(terminalService.update(id, terminal));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        terminalService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasRole('Administrador')")
    public TerminalResponse updateStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request) {
        Terminal terminal = terminalService.findById(id);
        if (terminal == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada");
        }
        terminal.setEstado(request.estado());
        terminal.setActivo(!"Inactiva".equalsIgnoreCase(request.estado()));
        return TerminalResponse.from(terminalService.save(terminal));
    }

    @PatchMapping("/{id}/region")
    @PreAuthorize("hasRole('Administrador')")
    public TerminalResponse assignRegion(@PathVariable Long id, @Valid @RequestBody AsignarRegionRequest request) {
        return TerminalResponse.from(terminalService.assignRegion(id, request.regionId()));
    }

    public record AsignarRegionRequest(@NotNull @Positive Long regionId) { }

    private List<Terminal> accessibleTerminals(List<Terminal> terminals, Authentication authentication) {
        if (hasGlobalReadAccess(authentication)) return terminals;
        var accessibleIds = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(Terminal::getId)
                .collect(java.util.stream.Collectors.toSet());
        return terminals.stream().filter(terminal -> accessibleIds.contains(terminal.getId())).toList();
    }

    private void requireTerminalAccess(Terminal terminal, Authentication authentication) {
        if (!hasGlobalReadAccess(authentication)
                && !terminalAccessService.hasTerminalAccess(authentication.getName(), terminal)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar una terminal fuera de tu alcance.");
        }
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_Administrador"));
    }
}
