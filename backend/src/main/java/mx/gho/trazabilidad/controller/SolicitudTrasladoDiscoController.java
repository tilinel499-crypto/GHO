package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.DecisionTrasladoDiscoRequest;
import mx.gho.trazabilidad.dto.request.SolicitudTrasladoDiscoRequest;
import mx.gho.trazabilidad.dto.response.SolicitudTrasladoDiscoResponse;
import mx.gho.trazabilidad.dto.response.TerminalDestinoTrasladoResponse;
import mx.gho.trazabilidad.serviceImpl.SolicitudTrasladoDiscoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/movimientos/traslados")
public class SolicitudTrasladoDiscoController {
    private final SolicitudTrasladoDiscoService transferService;

    public SolicitudTrasladoDiscoController(SolicitudTrasladoDiscoService transferService) {
        this.transferService = transferService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
    public List<SolicitudTrasladoDiscoResponse> findAll(Authentication authentication) {
        return transferService.findAll(authentication.getName(), hasGlobalAccess(authentication));
    }

    @GetMapping("/terminales-destino")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
    public List<TerminalDestinoTrasladoResponse> findTerminalDestinations() {
        return transferService.findTerminalDestinations();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
    public SolicitudTrasladoDiscoResponse create(@Valid @RequestBody SolicitudTrasladoDiscoRequest request,
            Authentication authentication) {
        return transferService.create(request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PatchMapping("/{id}/decision")
    @PreAuthorize("hasRole('Coordinador')")
    public SolicitudTrasladoDiscoResponse decide(@PathVariable Long id,
            @Valid @RequestBody DecisionTrasladoDiscoRequest decision, Authentication authentication) {
        return transferService.decide(id, decision, authentication.getName());
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_Administrador"::equals);
    }
}
