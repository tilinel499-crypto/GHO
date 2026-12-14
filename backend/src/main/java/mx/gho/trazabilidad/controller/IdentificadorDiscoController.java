package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearIdentificadorDiscoRequest;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.IdentificadorDiscoResponse;
import mx.gho.trazabilidad.dto.response.ResolucionIdentificadorDiscoResponse;
import mx.gho.trazabilidad.service.IdentificadorDiscoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/discos")
public class IdentificadorDiscoController {
    private final IdentificadorDiscoService identificadorService;

    public IdentificadorDiscoController(IdentificadorDiscoService identificadorService) {
        this.identificadorService = identificadorService;
    }

    @GetMapping("/identificadores/resolver")
    public ResolucionIdentificadorDiscoResponse resolver(@RequestParam String valor) {
        return identificadorService.buscar(valor);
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
}
