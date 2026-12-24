package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import mx.gho.trazabilidad.dto.request.RechazarSolicitudTerminalRequest;
import mx.gho.trazabilidad.dto.response.SolicitudTerminalResponse;
import mx.gho.trazabilidad.dto.response.TerminalProfileResponse;
import mx.gho.trazabilidad.dto.response.TerminalResponse;
import mx.gho.trazabilidad.serviceImpl.SolicitudTerminalService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/terminales")
@Validated
public class SolicitudTerminalController {
    private final SolicitudTerminalService service;

    public SolicitudTerminalController(SolicitudTerminalService service) {
        this.service = service;
    }

    @GetMapping("/solicitudes")
    @PreAuthorize("hasAnyRole('Administrador','Jefe')")
    public List<SolicitudTerminalResponse> findRequests(Authentication authentication) {
        return service.findRequests(authentication.getName(), hasRole(authentication, "Administrador"));
    }

    @PostMapping(value = "/solicitudes", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('Jefe')")
    public ResponseEntity<SolicitudTerminalResponse> createRequest(
            @RequestParam @NotBlank @Size(max = 150) String nombre,
            @RequestParam @NotBlank @Size(min = 2, max = 10) String codigo,
            @RequestParam(required = false) @Size(max = 200) String ubicacion,
            @RequestParam(required = false) MultipartFile logo,
            Authentication authentication) {
        SolicitudTerminalResponse request = service.createRequest(
                authentication.getName(), nombre, codigo, ubicacion, logo);
        return ResponseEntity.status(HttpStatus.CREATED).body(request);
    }

    @GetMapping("/solicitudes/{id}/logo")
    @PreAuthorize("hasAnyRole('Administrador','Jefe')")
    public ResponseEntity<Resource> loadRequestLogo(@PathVariable Long id, Authentication authentication) {
        boolean administrator = hasRole(authentication, "Administrador");
        Resource logo = service.loadRequestLogo(id, authentication.getName(), administrator);
        String fileName = service.requestLogoFileName(id, authentication.getName(), administrator);
        return imageResponse(logo, service.logoContentType(fileName));
    }

    @PostMapping("/solicitudes/{id}/aprobar")
    @PreAuthorize("hasRole('Administrador')")
    public TerminalResponse approve(
            @PathVariable Long id,
            @RequestParam @NotNull @Positive Long regionId,
            Authentication authentication) {
        return service.approve(id, regionId, authentication.getName());
    }

    @PostMapping("/solicitudes/{id}/rechazar")
    @PreAuthorize("hasRole('Administrador')")
    public SolicitudTerminalResponse reject(
            @PathVariable Long id,
            @Valid @RequestBody RechazarSolicitudTerminalRequest request,
            Authentication authentication) {
        return service.reject(id, authentication.getName(), request.motivo());
    }

    @GetMapping("/{id}/perfil")
    @PreAuthorize("hasAnyRole('Administrador','Jefe')")
    public TerminalProfileResponse profile(@PathVariable Long id, Authentication authentication) {
        return service.profile(id, authentication.getName(), hasRole(authentication, "Administrador"));
    }

    @GetMapping("/{id}/logo")
    @PreAuthorize("hasAnyRole('Administrador','Jefe')")
    public ResponseEntity<Resource> loadTerminalLogo(@PathVariable Long id, Authentication authentication) {
        boolean administrator = hasRole(authentication, "Administrador");
        Resource logo = service.loadTerminalLogo(id, authentication.getName(), administrator);
        String fileName = service.terminalLogoFileName(id);
        return imageResponse(logo, service.logoContentType(fileName));
    }

    private ResponseEntity<Resource> imageResponse(Resource image, String contentType) {
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(contentType))
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, "inline")
                .body(image);
    }

    private boolean hasRole(Authentication authentication, String role) {
        return authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(Set.of("ROLE_" + role)::contains);
    }
}
