package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarPoliticaPreventivaRequest;
import mx.gho.trazabilidad.dto.response.AnalisisDiscoPreventivoResponse;
import mx.gho.trazabilidad.dto.response.PoliticaPreventivaResponse;
import mx.gho.trazabilidad.service.MantenimientoPreventivoService;
import org.springframework.security.core.Authentication;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/mantenimiento-preventivo")
public class MantenimientoPreventivoController {
    private final MantenimientoPreventivoService service;

    public MantenimientoPreventivoController(MantenimientoPreventivoService service) {
        this.service = service;
    }

    @GetMapping("/analisis")
    @PreAuthorize("hasRole('Administrador')")
    public List<AnalisisDiscoPreventivoResponse> analizarDiscos() {
        return service.analizarDiscos();
    }

    @GetMapping("/politica")
    @PreAuthorize("hasRole('Administrador')")
    public PoliticaPreventivaResponse obtenerPolitica() {
        return service.obtenerPolitica();
    }

    @PutMapping("/politica")
    @PreAuthorize("hasRole('Administrador')")
    public PoliticaPreventivaResponse actualizarPolitica(
            @Valid @RequestBody ActualizarPoliticaPreventivaRequest request,
            Authentication authentication) {
        return service.actualizarPolitica(request, authentication.getName());
    }
}
