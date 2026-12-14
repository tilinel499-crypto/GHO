package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CrearEntregaTurnoRequest;
import mx.gho.trazabilidad.dto.response.EntregaTurnoResponse;
import mx.gho.trazabilidad.service.EntregaTurnoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/entregas-turno")
public class EntregaTurnoController {
    private final EntregaTurnoService entregaService;

    public EntregaTurnoController(EntregaTurnoService entregaService) {
        this.entregaService = entregaService;
    }

    @GetMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Consulta')")
    public List<EntregaTurnoResponse> findRecent(@RequestParam(defaultValue = "20") int limite) {
        return entregaService.findRecent(limite);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public EntregaTurnoResponse create(@Valid @RequestBody CrearEntregaTurnoRequest request,
            Authentication authentication) {
        return entregaService.create(request, authentication.getName());
    }

    @PostMapping("/{id}/recibir")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public EntregaTurnoResponse acknowledge(@PathVariable Long id, Authentication authentication) {
        return entregaService.acknowledge(id, authentication.getName());
    }
}
