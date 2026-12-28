package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ConsumoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.MovimientoRefaccionRequest;
import mx.gho.trazabilidad.dto.request.RefaccionPoliticaRequest;
import mx.gho.trazabilidad.dto.request.RefaccionRequest;
import mx.gho.trazabilidad.dto.request.ReservaRefaccionRequest;
import mx.gho.trazabilidad.dto.response.MovimientoRefaccionResponse;
import mx.gho.trazabilidad.dto.response.RefaccionResponse;
import mx.gho.trazabilidad.dto.response.ReservaRefaccionResponse;
import mx.gho.trazabilidad.service.RefaccionService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/refacciones")
public class RefaccionController {
    private final RefaccionService partService;

    public RefaccionController(RefaccionService partService) {
        this.partService = partService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico','Jefe')")
    public List<RefaccionResponse> findAll(Authentication authentication) {
        return partService.findAll(authentication.getName(), hasGlobalAccess(authentication));
    }

    @GetMapping("/reservas")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico','Jefe')")
    public List<ReservaRefaccionResponse> findActiveReservations(Authentication authentication) {
        return partService.findActiveReservations(authentication.getName(), hasGlobalAccess(authentication));
    }

    @GetMapping("/{id}/movimientos")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico','Jefe')")
    public List<MovimientoRefaccionResponse> findHistory(@PathVariable Long id, Authentication authentication) {
        return partService.findHistory(id, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Coordinador')")
    public RefaccionResponse create(@Valid @RequestBody RefaccionRequest request, Authentication authentication) {
        return partService.create(request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PutMapping("/{id}/politica")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador')")
    public RefaccionResponse updatePolicy(@PathVariable Long id,
            @Valid @RequestBody RefaccionPoliticaRequest request, Authentication authentication) {
        return partService.updatePolicy(id, request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PostMapping("/{id}/movimientos")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor')")
    public RefaccionResponse moveStock(@PathVariable Long id,
            @Valid @RequestBody MovimientoRefaccionRequest request, Authentication authentication) {
        return partService.moveStock(id, request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PostMapping("/{id}/reservas")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico')")
    public ReservaRefaccionResponse reserve(@PathVariable Long id,
            @Valid @RequestBody ReservaRefaccionRequest request, Authentication authentication) {
        return partService.reserve(id, request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PatchMapping("/reservas/{id}/consumo")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico')")
    public ReservaRefaccionResponse consume(@PathVariable Long id,
            @Valid @RequestBody ConsumoRefaccionRequest request, Authentication authentication) {
        return partService.consume(id, request, authentication.getName(), hasGlobalAccess(authentication));
    }

    @PatchMapping("/reservas/{id}/liberar")
    @PreAuthorize("hasAnyRole('Administrador','Coordinador','Supervisor','Tecnico')")
    public ReservaRefaccionResponse release(@PathVariable Long id, Authentication authentication) {
        return partService.release(id, authentication.getName(), hasGlobalAccess(authentication));
    }

    private boolean hasGlobalAccess(Authentication authentication) {
        return authentication.getAuthorities().stream().map(GrantedAuthority::getAuthority)
                .anyMatch("ROLE_Administrador"::equals);
    }
}
