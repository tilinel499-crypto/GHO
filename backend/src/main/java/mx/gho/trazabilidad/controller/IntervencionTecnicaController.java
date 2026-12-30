package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import mx.gho.trazabilidad.dto.request.IntervencionTecnicaRequest;
import mx.gho.trazabilidad.dto.response.IntervencionTecnicaResponse;
import mx.gho.trazabilidad.serviceImpl.IntervencionTecnicaServiceImpl;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/intervenciones")
public class IntervencionTecnicaController {
    private final IntervencionTecnicaServiceImpl service;
    private final TerminalAccessService terminalAccessService;

    public IntervencionTecnicaController(IntervencionTecnicaServiceImpl service,
            TerminalAccessService terminalAccessService) {
        this.service = service;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta','Jefe','Coordinador','Gerente')")
    public List<IntervencionTecnicaResponse> findAll(Authentication authentication,
            @RequestParam(required = false) String tecnico,
            @RequestParam(required = false) String terminal,
            @RequestParam(required = false) Long unidadId,
            @RequestParam(required = false) Long bandejaId,
            @RequestParam(required = false) Long discoId,
            @RequestParam(required = false) String actividad,
            @RequestParam(required = false) @Pattern(regexp = "Pendiente|En proceso|Finalizada|Cancelada") String estado,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "500") @Min(1) @Max(500) int size) {
        boolean technicianRole = hasRole(authentication, "Tecnico")
            && !hasRole(authentication, "Supervisor")
            && !hasRole(authentication, "Coordinador")
            && !hasRole(authentication, "Gerente")
            && !terminalAccessService.isJefe(authentication.getName());
        if (hasGlobalAccess(authentication)) {
            return service.findAll(authentication.getName(), technicianRole, tecnico, terminal,
                    unidadId, bandejaId, discoId, actividad, estado, desde, hasta, page, size);
        }
        List<String> assignedTerminals = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                .map(assigned -> assigned.getNombre())
                .filter(name -> terminal == null || name.toLowerCase(java.util.Locale.ROOT)
                        .contains(terminal.trim().toLowerCase(java.util.Locale.ROOT)))
                .toList();
        if (assignedTerminals.isEmpty()) return List.of();
        List<IntervencionTecnicaResponse> interventions = service.findAllWithinTerminals(authentication.getName(), technicianRole, tecnico, assignedTerminals,
                unidadId, bandejaId, discoId, actividad, estado, desde, hasta, page, size);
        if (!terminalAccessService.isJefe(authentication.getName())) return interventions;
        var teamAliases = terminalAccessService.jefeTeamAliases(authentication.getName());
        return interventions.stream()
                .filter(intervention -> terminalAccessService.isResponsibleForJefeTeam(
                        teamAliases, intervention.tecnico()))
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Tecnico')")
    public IntervencionTecnicaResponse create(@Valid @RequestBody IntervencionTecnicaRequest request,
            Authentication authentication) {
        return service.create(request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasAnyRole('Administrador','Tecnico')")
    public IntervencionTecnicaResponse updateEstado(@PathVariable Long id,
            @Valid @RequestBody EstadoIntervencionRequest request, Authentication authentication) {
        return service.updateEstado(id, request.estado(), request.resultado(), request.fechaFin(),
                request.observaciones(), authentication.getName(), hasRole(authentication, "Administrador"));
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .anyMatch(authority -> authority.getAuthority().equals("ROLE_" + role));
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
    }

    public record EstadoIntervencionRequest(
            @NotBlank @Pattern(regexp = "Pendiente|En proceso|Finalizada|Cancelada") String estado,
            String resultado,
            LocalDateTime fechaFin,
            String observaciones
    ) {}
}
