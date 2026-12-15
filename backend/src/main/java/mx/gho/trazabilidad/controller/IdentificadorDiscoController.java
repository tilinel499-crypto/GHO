package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearIdentificadorDiscoRequest;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.IdentificadorDiscoResponse;
import mx.gho.trazabilidad.dto.response.ResolucionIdentificadorDiscoResponse;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.service.IdentificadorDiscoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/discos")
public class IdentificadorDiscoController {
    private final IdentificadorDiscoService identificadorService;
    private final DiscoRepository discoRepository;
    private final TerminalAccessService terminalAccessService;

    public IdentificadorDiscoController(IdentificadorDiscoService identificadorService,
            DiscoRepository discoRepository, TerminalAccessService terminalAccessService) {
        this.identificadorService = identificadorService;
        this.discoRepository = discoRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @GetMapping("/identificadores/resolver")
    public ResolucionIdentificadorDiscoResponse resolver(@RequestParam String valor, Authentication authentication) {
        ResolucionIdentificadorDiscoResponse result = identificadorService.buscar(valor);
        if (result.encontrado() && !hasGlobalReadAccess(authentication)) {
            var disk = discoRepository.findById(result.disco().id())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                            HttpStatus.NOT_FOUND, "Disco no encontrado"));
            terminalAccessService.requireDiskAccess(disk, authentication.getName(), false);
        }
        return result;
    }

    @GetMapping("/{discoId}/identificadores")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public List<IdentificadorDiscoResponse> listar(@PathVariable Long discoId) {
        return identificadorService.listar(discoId);
    }

    @PostMapping("/{discoId}/identificadores")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor')")
    public ResponseEntity<IdentificadorDiscoResponse> registrar(@PathVariable Long discoId,
            @Valid @RequestBody CrearIdentificadorDiscoRequest request, Authentication authentication) {
        IdentificadorDiscoResponse response = identificadorService.registrar(discoId, request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    private boolean hasGlobalReadAccess(Authentication authentication) {
        return authentication != null && authentication.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .anyMatch(Set.of("ROLE_Administrador", "ROLE_Supervisor", "ROLE_Consulta")::contains);
    }
}
