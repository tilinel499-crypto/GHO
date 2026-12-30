package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.OperacionDiariaTecnicaRequest;
import mx.gho.trazabilidad.dto.response.OperacionDiariaTecnicaResponse;
import mx.gho.trazabilidad.service.OperacionDiariaTecnicaService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/operaciones-diarias")
public class OperacionDiariaTecnicaController {
    private final OperacionDiariaTecnicaService operationService;

    public OperacionDiariaTecnicaController(OperacionDiariaTecnicaService operationService) {
        this.operationService = operationService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Jefe','Coordinador','Gerente')")
    public List<OperacionDiariaTecnicaResponse> findAll(Authentication authentication) {
        return operationService.findAll(authentication.getName(), hasGlobalReadAccess(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar')")
    public OperacionDiariaTecnicaResponse create(
            @Valid @RequestBody OperacionDiariaTecnicaRequest request,
            Authentication authentication) {
        return operationService.create(request, authentication.getName(), hasGlobalAccess(authentication));
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return hasRole(authentication, "Administrador");
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_" + role));
    }
}
