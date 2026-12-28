package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarPoliticaPreventivaRequest;
import mx.gho.trazabilidad.dto.response.AnalisisDiscoPreventivoResponse;
import mx.gho.trazabilidad.dto.response.PoliticaPreventivaResponse;
import mx.gho.trazabilidad.service.MantenimientoPreventivoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/mantenimiento-preventivo")
public class MantenimientoPreventivoController {
    private final MantenimientoPreventivoService service;
    private final TerminalAccessService terminalAccessService;

    public MantenimientoPreventivoController(MantenimientoPreventivoService service,
            TerminalAccessService terminalAccessService) {
        this.service = service;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping("/analisis")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
    public List<AnalisisDiscoPreventivoResponse> analizarDiscos(Authentication authentication) {
        List<AnalisisDiscoPreventivoResponse> analysis = service.analizarDiscos();
        if (hasGlobalReadAccess(authentication)) {
            return analysis;
        }
        Set<String> assignedTerminals = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(terminal -> terminal.getNombre())
                .collect(java.util.stream.Collectors.toSet());
        return analysis.stream()
                .filter(item -> assignedTerminals.contains(item.terminal()))
                .toList();
    }

    @GetMapping("/politica")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
    public PoliticaPreventivaResponse obtenerPolitica() {
        return service.obtenerPolitica();
    }

    @PutMapping("/politica")
    @PreAuthorize("hasRole('Administrador')")
    public PoliticaPreventivaResponse actualizarPolitica(
            @Valid @RequestBody ActualizarPoliticaPreventivaRequest request,
            Authentication authentication) {
        return service.actualizarPolitica(request, authentication.getName());
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_Administrador"));
    }
}
