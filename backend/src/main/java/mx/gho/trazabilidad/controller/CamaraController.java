package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CamaraRequest;
import mx.gho.trazabilidad.entity.Camara;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.service.CamaraService;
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
@RequestMapping("/api/camaras")
public class CamaraController {

    private final CamaraService camaraService;
    private final TerminalService terminalService;
    private final GrabadorService grabadorService;

    public CamaraController(CamaraService camaraService, TerminalService terminalService, GrabadorService grabadorService) {
        this.camaraService = camaraService;
        this.terminalService = terminalService;
        this.grabadorService = grabadorService;
    }

    @GetMapping
    public List<Camara> findAll(@RequestParam(required = false) Long terminalId, @RequestParam(required = false) Long grabadorId) {
        if (terminalId != null) return camaraService.findByTerminalId(terminalId);
        if (grabadorId != null) return camaraService.findByGrabadorId(grabadorId);
        return camaraService.findAll();
    }

    @GetMapping("/{id}")
    public Camara findById(@PathVariable Long id) {
        Camara camara = camaraService.findById(id);
        if (camara == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cámara no encontrada");
        return camara;
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public ResponseEntity<Camara> create(@Valid @RequestBody CamaraRequest request) {
        Camara camara = toEntity(request);
        camara.setFechaCreacion(LocalDateTime.now());
        Camara saved = camaraService.save(camara);
        var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
        return ResponseEntity.created(location).body(saved);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
    public Camara update(@PathVariable Long id, @Valid @RequestBody CamaraRequest request) {
        Camara entidad = toEntity(request);
        return camaraService.update(id, entidad);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('Administrador')")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        camaraService.delete(id);
        return ResponseEntity.noContent().build();
    }

    private Camara toEntity(CamaraRequest request) {
        Camara camara = new Camara();
        camara.setClave(request.clave());
        camara.setMarca(request.marca());
        camara.setModelo(request.modelo());
        camara.setTipo(request.tipo());
        camara.setIp(request.ip());
        camara.setUbicacion(request.ubicacion());
        camara.setEstado(request.estado() == null || request.estado().isBlank() ? "Activa" : request.estado());
        camara.setActivo(request.activo() == null || request.activo());

        if (request.terminalId() != null) {
            Terminal terminal = terminalService.findById(request.terminalId());
            if (terminal == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Terminal no encontrada");
            camara.setTerminal(terminal);
        }

        if (request.grabadorId() != null) {
            Grabador grabador = grabadorService.findById(request.grabadorId());
            if (grabador == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Grabador no encontrado");
            camara.setGrabador(grabador);
        }

        return camara;
    }
}
