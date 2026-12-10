package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.GrabadorRequest;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.service.GrabadorService;
import mx.gho.trazabilidad.service.TerminalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/grabadores")
public class GrabadorController {

    private final GrabadorService grabadorService;
    private final TerminalService terminalService;

    public GrabadorController(GrabadorService grabadorService, TerminalService terminalService) {
        this.grabadorService = grabadorService;
        this.terminalService = terminalService;
    }

    @GetMapping
    public List<Grabador> findAll(@RequestParam(required = false) Long terminalId) {
        if (terminalId != null) return grabadorService.findByTerminalId(terminalId);
        return grabadorService.findAll();
    }

    @GetMapping("/{id}")
    public Grabador findById(@PathVariable Long id) {
        Grabador grabador = grabadorService.findById(id);
        if (grabador == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Grabador no encontrado");
        return grabador;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public ResponseEntity<Grabador> create(@Valid @RequestBody GrabadorRequest request) {
        Grabador grabador = toEntity(request);
        grabador.setFechaCreacion(LocalDateTime.now());
        Grabador saved = grabadorService.save(grabador);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public Grabador update(@PathVariable Long id, @Valid @RequestBody GrabadorRequest request) {
        Grabador entidad = toEntity(request);
        return grabadorService.update(id, entidad);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        grabadorService.delete(id);
        return ResponseEntity.noContent().build();
    }

    private Grabador toEntity(GrabadorRequest request) {
        Grabador grabador = new Grabador();
        grabador.setTipo(request.tipo());
        grabador.setMarca(request.marca());
        grabador.setModelo(request.modelo());
        grabador.setIp(request.ip());
        grabador.setUbicacion(request.ubicacion());
        grabador.setActivo(request.activo() == null || request.activo());
        grabador.setCapacidadMaxima(request.capacidadMaxima() == null ? 8 : request.capacidadMaxima());

        if (request.terminalId() != null) {
            Terminal terminal = terminalService.findById(request.terminalId());
            if (terminal == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Terminal no encontrada");
            grabador.setTerminal(terminal);
        }

        return grabador;
    }
}
