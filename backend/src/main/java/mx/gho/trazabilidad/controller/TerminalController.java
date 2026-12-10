package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CambioEstadoRequest;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.service.TerminalService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
@RequestMapping("/api/terminales")
public class TerminalController {

    private final TerminalService terminalService;

    public TerminalController(TerminalService terminalService) {
        this.terminalService = terminalService;
    }

    @GetMapping
    public List<Terminal> findAll(@RequestParam(required = false) String estado) {
        return estado == null ? terminalService.findAll() : terminalService.findByEstado(estado);
    }

    @GetMapping("/{id}")
    public Terminal findById(@PathVariable Long id) {
        Terminal terminal = terminalService.findById(id);
        if (terminal == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada");
        }
        return terminal;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public ResponseEntity<Terminal> create(@Valid @RequestBody Terminal terminal) {
        terminal.setFechaCreacion(LocalDateTime.now());
        Terminal saved = terminalService.save(terminal);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public Terminal update(@PathVariable Long id, @Valid @RequestBody Terminal terminal) {
        return terminalService.update(id, terminal);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        terminalService.delete(id);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/estado")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public Terminal updateStatus(@PathVariable Long id, @Valid @RequestBody CambioEstadoRequest request) {
        Terminal terminal = terminalService.findById(id);
        if (terminal == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada");
        }
        terminal.setEstado(request.estado());
        terminal.setActivo(!"Inactiva".equalsIgnoreCase(request.estado()));
        return terminalService.save(terminal);
    }
}
