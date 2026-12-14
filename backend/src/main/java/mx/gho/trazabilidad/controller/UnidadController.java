package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.UnidadCapturaRequest;
import mx.gho.trazabilidad.dto.request.UnidadCreateRequest;
import mx.gho.trazabilidad.dto.request.UnidadUpdateRequest;
import mx.gho.trazabilidad.dto.response.UnidadOpcionResponse;
import mx.gho.trazabilidad.dto.response.UnidadResponse;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.UnidadAdministracionService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@RestController
@RequestMapping("/api/unidades")
public class UnidadController {
    private final UnidadRepository unidadRepository;
    private final UnidadAdministracionService administracionService;
    private final TerminalAccessService terminalAccessService;

    public UnidadController(UnidadRepository unidadRepository, UnidadAdministracionService administracionService,
            TerminalAccessService terminalAccessService) {
        this.unidadRepository = unidadRepository;
        this.administracionService = administracionService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @Transactional(readOnly = true)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Auxiliar','Consulta')")
    public List<UnidadOpcionResponse> findActive(Authentication authentication) {
        boolean terminalScoped = hasRole(authentication, "Tecnico") || hasRole(authentication, "Auxiliar");
        boolean globalAccess = hasGlobalAccess(authentication) || hasRole(authentication, "Consulta");
        List<mx.gho.trazabilidad.entity.Unidad> units = terminalScoped && !globalAccess
                ? unidadRepository.findByTerminalIdAndActivoTrueOrderByClaveAsc(
                        terminalAccessService.requireUserTerminal(authentication.getName()).getId())
                : unidadRepository.findByActivoTrueOrderByClaveAsc();
        return units.stream()
                .map(UnidadOpcionResponse::from)
                .toList();
    }

    @GetMapping("/administracion")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public List<UnidadResponse> findAll() {
        return administracionService.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public UnidadResponse create(@Valid @RequestBody UnidadCreateRequest request, Authentication authentication) {
        return administracionService.create(request, authentication.getName());
    }

    @PostMapping("/captura")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public UnidadOpcionResponse createFromCapture(
            @Valid @RequestBody UnidadCapturaRequest request,
            Authentication authentication) {
        return administracionService.createFromCapture(
                request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public UnidadResponse update(@PathVariable Long id, @Valid @RequestBody UnidadUpdateRequest request,
            Authentication authentication) {
        return administracionService.update(id, request, authentication.getName());
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return hasRole(authentication, "Administrador") || hasRole(authentication, "Supervisor");
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(authority -> authority.equals("ROLE_" + role));
    }
}
