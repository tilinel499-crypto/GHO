package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarSeguimientoOperativoRequest;
import mx.gho.trazabilidad.dto.request.CrearSeguimientoOperativoRequest;
import mx.gho.trazabilidad.dto.response.SeguimientoOperativoResponse;
import mx.gho.trazabilidad.serviceImpl.SeguimientoOperativoService;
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
import java.util.Set;

@RestController
@RequestMapping("/api/seguimientos-operativos")
@PreAuthorize("isAuthenticated()")
public class SeguimientoOperativoController {
    private final SeguimientoOperativoService followupService;

    public SeguimientoOperativoController(SeguimientoOperativoService followupService) {
        this.followupService = followupService;
    }

    @GetMapping
    public List<SeguimientoOperativoResponse> findAll(Authentication authentication) {
        return followupService.findAll(authentication.getName(), hasGlobalAccess(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Gerente','Tecnico','Auxiliar','Coordinador','Jefe')")
    public SeguimientoOperativoResponse create(@Valid @RequestBody CrearSeguimientoOperativoRequest request,
            Authentication authentication) {
        return followupService.create(request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Gerente','Tecnico','Auxiliar','Coordinador','Jefe')")
    public SeguimientoOperativoResponse update(@PathVariable Long id,
            @Valid @RequestBody ActualizarSeguimientoOperativoRequest request,
            Authentication authentication) {
        return followupService.update(id, request, authentication.getName(), hasGlobalAccess(authentication));
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
    }
}
