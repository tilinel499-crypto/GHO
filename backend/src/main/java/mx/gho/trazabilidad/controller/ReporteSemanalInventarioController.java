package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.ReporteSemanalInventarioResponse;
import mx.gho.trazabilidad.entity.ReporteSemanalInventario;
import mx.gho.trazabilidad.serviceImpl.ReporteSemanalInventarioService;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.List;

@RestController
@RequestMapping("/api/reportes/inventario-semanal")
@PreAuthorize("hasRole('Administrador') or (hasRole('Gerente') and hasRole('Supervisor'))")
public class ReporteSemanalInventarioController {
	private final ReporteSemanalInventarioService service;

	public ReporteSemanalInventarioController(ReporteSemanalInventarioService service) {
		this.service = service;
	}

	@GetMapping
	public List<ReporteSemanalInventarioResponse> findRecent() {
		return service.findRecent();
	}

	@PostMapping("/generar")
	@PreAuthorize("hasRole('Administrador')")
	public ReporteSemanalInventarioResponse generate() {
		return service.generateCurrentWeek();
	}

	@GetMapping("/{id}/contenido")
	public ResponseEntity<ByteArrayResource> download(@PathVariable Long id) {
		ReporteSemanalInventario report = service.findById(id);
		String filename = "inventario-semanal-" + report.getSemanaInicio() + ".csv";
		byte[] contents = report.getContenidoCsv().getBytes(StandardCharsets.UTF_8);
		return ResponseEntity.ok()
				.contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
				.header(HttpHeaders.CONTENT_DISPOSITION,
						ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString())
				.contentLength(contents.length)
				.body(new ByteArrayResource(contents));
	}
}
