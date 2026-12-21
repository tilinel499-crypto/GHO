package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearEntregaTurnoRequest;
import mx.gho.trazabilidad.dto.response.EntregaTurnoResponse;
import mx.gho.trazabilidad.service.EntregaTurnoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Objects;

@RestController
@RequestMapping("/api/entregas-turno")
public class EntregaTurnoController {
    private final EntregaTurnoService entregaService;
    private final mx.gho.trazabilidad.serviceImpl.TerminalAccessService terminalAccessService;

    public EntregaTurnoController(EntregaTurnoService entregaService,
            mx.gho.trazabilidad.serviceImpl.TerminalAccessService terminalAccessService) {
        this.entregaService = entregaService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Consulta')")
    public List<EntregaTurnoResponse> findRecent(@RequestParam(defaultValue = "20") int limite,
            Authentication authentication) {
        List<EntregaTurnoResponse> deliveries = entregaService.findRecent(limite);
        if (hasGlobalAccess(authentication)) return deliveries;
        var terminals = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(terminal -> terminal.getNombre().toLowerCase(java.util.Locale.ROOT))
                .collect(java.util.stream.Collectors.toSet());
        return deliveries.stream()
                .filter(delivery -> terminals.contains(delivery.terminal().toLowerCase(java.util.Locale.ROOT)))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public EntregaTurnoResponse create(@Valid @RequestBody CrearEntregaTurnoRequest request,
            Authentication authentication) {
        requireTerminal(request.terminal(), authentication);
        return entregaService.create(request, authentication.getName());
    }

    @PostMapping("/{id}/recibir")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public EntregaTurnoResponse acknowledge(@PathVariable Long id, Authentication authentication) {
        EntregaTurnoResponse delivery = entregaService.findById(id);
        requireTerminal(delivery.terminal(), authentication);
        return entregaService.acknowledge(id, authentication.getName());
    }

    private void requireTerminal(String requestedTerminal, Authentication authentication) {
        if (!hasGlobalAccess(authentication) && terminalAccessService.requireUserTerminals(authentication.getName())
                .stream().noneMatch(terminal -> terminal.getNombre().equalsIgnoreCase(requestedTerminal.trim()))) {
            throw new org.springframework.web.server.ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes consultar o registrar entregas de tu terminal.");
        }
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_Administrador"::equals);
    }
}
