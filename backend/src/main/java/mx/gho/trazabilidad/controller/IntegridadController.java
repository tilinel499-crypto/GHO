package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.AsignarCasoIntegridadRequest;
import mx.gho.trazabilidad.dto.request.NotaCasoIntegridadRequest;
import mx.gho.trazabilidad.dto.request.ResolverCasoIntegridadRequest;
import mx.gho.trazabilidad.dto.response.CasoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.EscaneoIntegridadResponse;
import mx.gho.trazabilidad.dto.response.IntegridadTecnicoResponse;
import mx.gho.trazabilidad.service.IntegridadService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/integridad")
public class IntegridadController {
    private final IntegridadService integridadService;

    public IntegridadController(IntegridadService integridadService) {
        this.integridadService = integridadService;
    }

    @GetMapping("/tecnicos")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public List<IntegridadTecnicoResponse> findTechnicians() {
        return integridadService.findTechnicians();
    }

    @GetMapping("/casos")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Consulta','Tecnico')")
    public List<CasoIntegridadResponse> findCases(
            Authentication authentication,
            @RequestParam(required = false) String estado,
            @RequestParam(defaultValue = "200") int limite) {
        boolean technician = hasRole(authentication, "Tecnico");
        return integridadService.findCases(estado, limite, technician ? authentication.getName() : null);
    }

    @PostMapping("/escaneos")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public EscaneoIntegridadResponse scan(Authentication authentication) {
        return integridadService.scan(authentication.getName(), 2000);
    }

    @PatchMapping("/casos/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public CasoIntegridadResponse updateCase(@PathVariable Long id,
            @Valid @RequestBody ResolverCasoIntegridadRequest request, Authentication authentication) {
        return integridadService.updateCase(id, request.estado(), request.nota(), authentication.getName());
    }

    @PatchMapping("/casos/{id}/asignacion")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public CasoIntegridadResponse assignCase(@PathVariable Long id,
            @Valid @RequestBody AsignarCasoIntegridadRequest request, Authentication authentication) {
        return integridadService.assignCase(id, request.tecnicoUsername(), request.fechaObjetivo(),
                authentication.getName());
    }

    @PatchMapping("/casos/{id}/revision")
    @PreAuthorize("hasRole('Tecnico')")
    public CasoIntegridadResponse startReview(@PathVariable Long id,
            @Valid @RequestBody NotaCasoIntegridadRequest request, Authentication authentication) {
        return integridadService.startReview(id, request.nota(), authentication.getName());
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_" + role));
    }
}
