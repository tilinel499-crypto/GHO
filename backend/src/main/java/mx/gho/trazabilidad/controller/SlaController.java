package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarPoliticaSlaRequest;
import mx.gho.trazabilidad.dto.response.EscalamientoSlaResponse;
import mx.gho.trazabilidad.dto.response.PoliticaSlaResponse;
import mx.gho.trazabilidad.service.SlaManagementService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/sla")
public class SlaController {
    private final SlaManagementService slaService;
    private final TerminalAccessService terminalAccessService;

    public SlaController(SlaManagementService slaService, TerminalAccessService terminalAccessService) {
        this.slaService = slaService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping("/politicas")
    @PreAuthorize("hasRole('Administrador')")
    public List<PoliticaSlaResponse> findPolicies() {
        return slaService.findPolicies();
    }

    @PutMapping("/politicas/{prioridad}")
    @PreAuthorize("hasRole('Administrador')")
    public PoliticaSlaResponse updatePolicy(@PathVariable String prioridad,
            @Valid @RequestBody ActualizarPoliticaSlaRequest request, Authentication authentication) {
        return slaService.updatePolicy(prioridad, request, authentication.getName());
    }

    @GetMapping("/escalamientos")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Jefe')")
    public List<EscalamientoSlaResponse> findEscalations(
            @RequestParam(defaultValue = "100") int limite, Authentication authentication) {
        boolean administrator = authentication.getAuthorities().stream()
                .anyMatch(authority -> "ROLE_Administrador".equals(authority.getAuthority()));
        if (administrator) return slaService.findEscalations(limite);

        Set<String> terminalNames = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(terminal -> terminal.getNombre())
                .collect(Collectors.toSet());
        return slaService.findEscalations(limite, terminalNames);
    }
}
