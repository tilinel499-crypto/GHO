package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.RegistrarPruebaRestauracionRequest;
import mx.gho.trazabilidad.dto.response.EstadoRespaldosResponse;
import mx.gho.trazabilidad.dto.response.RespaldoBaseDatosResponse;
import mx.gho.trazabilidad.service.RespaldosService;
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
@RequestMapping("/api/respaldos")
@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
public class RespaldosController {
    private final RespaldosService respaldosService;

    public RespaldosController(RespaldosService respaldosService) {
        this.respaldosService = respaldosService;
    }

    @GetMapping("/estado")
    public EstadoRespaldosResponse status() {
        return respaldosService.status();
    }

    @GetMapping
    public List<RespaldoBaseDatosResponse> findAll(@RequestParam(defaultValue = "100") int limite) {
        return respaldosService.findAll(limite);
    }

    @PostMapping
    @PreAuthorize("hasRole('Administrador')")
    public RespaldoBaseDatosResponse create(Authentication authentication) {
        return respaldosService.create(authentication.getName());
    }

    @PostMapping("/{id}/verificar")
    public RespaldoBaseDatosResponse verify(@PathVariable Long id, Authentication authentication) {
        return respaldosService.verify(id, authentication.getName());
    }

    @PostMapping("/{id}/pruebas-restauracion")
    @PreAuthorize("hasRole('Administrador')")
    public RespaldoBaseDatosResponse recordRestoreTest(@PathVariable Long id,
            @Valid @RequestBody RegistrarPruebaRestauracionRequest request, Authentication authentication) {
        return respaldosService.recordRestoreTest(id, request, authentication.getName());
    }
}
