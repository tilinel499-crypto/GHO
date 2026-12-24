package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.RegionRequest;
import mx.gho.trazabilidad.dto.response.RegionResponse;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.repository.RegionRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@RestController
@RequestMapping("/api/regiones")
@PreAuthorize("hasRole('Administrador')")
public class RegionController {
    private final RegionRepository regionRepository;

    public RegionController(RegionRepository regionRepository) {
        this.regionRepository = regionRepository;
    }

    @GetMapping
    public List<RegionResponse> findAll() {
        return regionRepository.findAllByActivaTrueOrderByNombreAsc().stream()
                .map(RegionResponse::from)
                .toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public RegionResponse create(@Valid @RequestBody RegionRequest request) {
        String code = request.codigo().trim().toUpperCase(Locale.ROOT);
        String name = request.nombre().trim();
        if (regionRepository.existsByCodigoIgnoreCase(code)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El código de región ya está registrado.");
        }
        if (regionRepository.existsByNombreIgnoreCase(name)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El nombre de región ya está registrado.");
        }
        Region region = new Region();
        region.setCodigo(code);
        region.setNombre(name);
        return RegionResponse.from(regionRepository.save(region));
    }
}
