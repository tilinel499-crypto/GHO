package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarPoliticaSlaRequest;
import mx.gho.trazabilidad.dto.response.EscalamientoSlaResponse;
import mx.gho.trazabilidad.dto.response.PoliticaSlaResponse;
import mx.gho.trazabilidad.service.SlaManagementService;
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

@RestController
@RequestMapping("/api/sla")
@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
public class SlaController {
    private final SlaManagementService slaService;

    public SlaController(SlaManagementService slaService) {
        this.slaService = slaService;
    }

    @GetMapping("/politicas")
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
    public List<EscalamientoSlaResponse> findEscalations(
            @RequestParam(defaultValue = "100") int limite) {
        return slaService.findEscalations(limite);
    }
}
