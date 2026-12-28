package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearSolicitudCorreccionRequest;
import mx.gho.trazabilidad.dto.request.DecisionSolicitudCorreccionRequest;
import mx.gho.trazabilidad.dto.response.SolicitudCorreccionOperacionResponse;
import mx.gho.trazabilidad.repository.SolicitudCorreccionOperacionRepository;
import mx.gho.trazabilidad.serviceImpl.SolicitudCorreccionOperacionServiceImpl;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.transaction.annotation.Transactional;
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
@RequestMapping("/api/solicitudes-correccion")
public class SolicitudCorreccionOperacionController {
    private final SolicitudCorreccionOperacionRepository requestRepository;
    private final SolicitudCorreccionOperacionServiceImpl requestService;
    private final TerminalAccessService terminalAccessService;

    public SolicitudCorreccionOperacionController(SolicitudCorreccionOperacionRepository requestRepository,
            SolicitudCorreccionOperacionServiceImpl requestService, TerminalAccessService terminalAccessService) {
        this.requestRepository = requestRepository;
        this.requestService = requestService;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Jefe','Auxiliar')")
    @Transactional(readOnly = true)
    public List<SolicitudCorreccionOperacionResponse> findAll(Authentication authentication) {
        var requests = hasRole(authentication, "Administrador")
                ? requestRepository.findAllByOrderByFechaCreacionDesc()
                : hasRole(authentication, "Coordinador") || hasRole(authentication, "Jefe")
                    ? requestRepository.findByOperacion_Unidad_Terminal_IdInOrderByFechaCreacionDesc(
                            terminalAccessService.requireUserTerminals(authentication.getName()).stream()
                                    .map(terminal -> terminal.getId()).toList())
                    : requestRepository.findBySolicitanteIgnoreCaseOrderByFechaCreacionDesc(authentication.getName());
        return requests.stream().map(SolicitudCorreccionOperacionResponse::from).toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('Auxiliar')")
    @ResponseStatus(HttpStatus.CREATED)
    public SolicitudCorreccionOperacionResponse create(@Valid @RequestBody CrearSolicitudCorreccionRequest request,
            Authentication authentication) {
        return requestService.create(request, authentication.getName());
    }

    @PatchMapping("/{id}/decision")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador')")
    @Transactional
    public SolicitudCorreccionOperacionResponse decide(@PathVariable Long id,
            @Valid @RequestBody DecisionSolicitudCorreccionRequest request, Authentication authentication) {
        boolean globalAccess = hasRole(authentication, "Administrador");
        return requestService.decide(id, request, authentication.getName(), globalAccess);
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication != null && authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(Set.of("ROLE_" + role)::contains);
    }
}
