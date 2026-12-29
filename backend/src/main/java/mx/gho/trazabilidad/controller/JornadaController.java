package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.JornadaEmpleadoResponse;
import mx.gho.trazabilidad.dto.response.JornadaPersonalResponse;
import mx.gho.trazabilidad.service.JornadaService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/jornadas")
public class JornadaController {
    private final JornadaService jornadaService;

    public JornadaController(JornadaService jornadaService) {
        this.jornadaService = jornadaService;
    }

    @GetMapping("/mi-dia")
    @PreAuthorize("hasAnyRole('Administrador','Jefe','Supervisor','Coordinador','Tecnico','Auxiliar')")
    public JornadaPersonalResponse findMyDay(Authentication authentication) {
        return jornadaService.findMyDay(authentication.getName());
    }

    @PostMapping("/iniciar")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Jefe','Supervisor','Coordinador','Tecnico','Auxiliar')")
    public JornadaPersonalResponse start(Authentication authentication) {
        return jornadaService.start(authentication.getName());
    }

    @PostMapping("/finalizar")
    @PreAuthorize("hasAnyRole('Administrador','Jefe','Supervisor','Coordinador','Tecnico','Auxiliar')")
    public JornadaPersonalResponse finish(Authentication authentication) {
        return jornadaService.finish(authentication.getName());
    }

    @GetMapping("/equipo")
    @PreAuthorize("hasAnyRole('Administrador','Jefe')")
    public List<JornadaEmpleadoResponse> findTeamToday(Authentication authentication) {
        return jornadaService.findTeamToday(authentication.getName());
    }
}
