package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.BandejaRequest;
import mx.gho.trazabilidad.dto.request.ConciliarAsignacionBandejaRequest;
import mx.gho.trazabilidad.dto.response.BandejaResponse;
import mx.gho.trazabilidad.service.BandejaService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.List;

@RestController
@RequestMapping("/api/bandejas")
public class BandejaController {

    private final BandejaService bandejaService;
    private final TerminalAccessService terminalAccessService;

    public BandejaController(BandejaService bandejaService, TerminalAccessService terminalAccessService) {
        this.bandejaService = bandejaService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta')")
    public List<BandejaResponse> findAll(@RequestParam(required = false) Long grabadorId, Authentication authentication) {
        List<BandejaResponse> trays = bandejaService.findAll(grabadorId);
        if (hasGlobalReadAccess(authentication)) return trays;
        var terminalIds = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(terminal -> terminal.getId())
                .collect(java.util.stream.Collectors.toSet());
        return trays.stream().filter(tray -> terminalIds.contains(tray.terminalId())).toList();
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta')")
    public BandejaResponse findById(@PathVariable Long id, Authentication authentication) {
        BandejaResponse tray = bandejaService.findById(id);
        if (!hasGlobalReadAccess(authentication)
                && !terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                        .anyMatch(terminal -> terminal.getId().equals(tray.terminalId()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar una bandeja de otra terminal.");
        }
        return tray;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public ResponseEntity<BandejaResponse> create(@Valid @RequestBody BandejaRequest request,
            Authentication authentication) {
        boolean globalAccess = hasGlobalReadAccess(authentication);
        BandejaResponse saved = bandejaService.create(request, authentication.getName(), globalAccess);
        var location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(saved.id())
                .toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @PostMapping("/{id}/conciliar")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public BandejaResponse reconcileAssignment(
            @PathVariable Long id,
            @Valid @RequestBody ConciliarAsignacionBandejaRequest request,
            org.springframework.security.core.Authentication authentication) {
        return bandejaService.reconcileAssignment(id, request, authentication.getName(),
                hasGlobalReadAccess(authentication));
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_Administrador"));
    }
}
