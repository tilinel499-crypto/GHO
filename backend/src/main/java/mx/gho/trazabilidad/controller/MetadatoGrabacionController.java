package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.MetadatoGrabacionRequest;
import mx.gho.trazabilidad.dto.response.MetadatoGrabacionResponse;
import mx.gho.trazabilidad.serviceImpl.MetadatoGrabacionServiceImpl;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/metadatos-grabacion")
public class MetadatoGrabacionController {
    private final MetadatoGrabacionServiceImpl service;

    public MetadatoGrabacionController(MetadatoGrabacionServiceImpl service) {
        this.service = service;
    }

    @GetMapping
    public List<MetadatoGrabacionResponse> findAll(@RequestParam(required = false) Long discoId) {
        return service.findAll(discoId);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('Administrador','Tecnico')")
    public MetadatoGrabacionResponse create(@Valid @RequestBody MetadatoGrabacionRequest request,
            Authentication authentication) {
        return service.create(request, authentication.getName());
    }
}
