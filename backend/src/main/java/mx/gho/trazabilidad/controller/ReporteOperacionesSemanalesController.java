package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.serviceImpl.ReporteOperacionesSemanalesService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;

@RestController
@RequestMapping("/api/reportes/operaciones-semanales")
@PreAuthorize("hasRole('Administrador') or (hasRole('Gerente') and hasRole('Supervisor'))")
public class ReporteOperacionesSemanalesController {
    private final ReporteOperacionesSemanalesService service;

    public ReporteOperacionesSemanalesController(ReporteOperacionesSemanalesService service) {
        this.service = service;
    }

    @GetMapping("/contenido")
    public ResponseEntity<ByteArrayResource> download(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        String contents = service.generate(desde, hasta);
        String period = desde == null || hasta == null ? "semana-actual" : desde + "-a-" + hasta;
        byte[] bytes = contents.getBytes(StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("operaciones-" + period + ".csv").build().toString())
                .contentLength(bytes.length)
                .body(new ByteArrayResource(bytes));
    }
}
