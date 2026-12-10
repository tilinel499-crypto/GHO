package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.ArchivoEvidenciaResponse;
import mx.gho.trazabilidad.entity.ArchivoEvidencia;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.service.EvidenciaService;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/evidencias")
public class EvidenciaController {
	private final EvidenciaService evidenciaService;
	private final EventoOperativoRepository eventoRepository;

	public EvidenciaController(EvidenciaService evidenciaService, EventoOperativoRepository eventoRepository) {
		this.evidenciaService = evidenciaService;
		this.eventoRepository = eventoRepository;
	}

	@GetMapping
	public List<ArchivoEvidenciaResponse> findAll(@RequestParam String tipo, @RequestParam String id) {
		return evidenciaService.findAll(tipo, id).stream().map(ArchivoEvidenciaResponse::from).toList();
	}

	@GetMapping("/{id}/contenido")
	public ResponseEntity<Resource> load(@PathVariable Long id) {
		ArchivoEvidencia archivo = evidenciaService.findById(id);
		Resource resource = evidenciaService.load(id);
		return ResponseEntity.ok()
				.contentType(MediaType.parseMediaType(archivo.getTipoContenido()))
				.contentLength(archivo.getTamano())
				.cacheControl(CacheControl.noStore())
				.header("X-Content-Type-Options", "nosniff")
				.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment()
						.filename(archivo.getNombreOriginal(), StandardCharsets.UTF_8).build().toString())
				.body(resource);
	}

	@PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public ResponseEntity<ArchivoEvidenciaResponse> upload(
			@RequestParam String tipo,
			@RequestParam String id,
			@RequestParam("archivo") MultipartFile archivo,
			Authentication authentication) {
		ArchivoEvidencia saved = evidenciaService.save(tipo, id, archivo, authentication.getName());
		recordEvent(saved, "EVIDENCIA_ADJUNTADA");
		return ResponseEntity.status(201).body(ArchivoEvidenciaResponse.from(saved));
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public ResponseEntity<Void> delete(@PathVariable Long id) {
		ArchivoEvidencia evidence = evidenciaService.findById(id);
		evidenciaService.delete(id);
		recordEvent(evidence, "EVIDENCIA_ELIMINADA");
		return ResponseEntity.noContent().build();
	}

	private void recordEvent(ArchivoEvidencia evidence, String action) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo(evidence.getTipoObjetivo());
		event.setEntidadId(evidence.getIdObjetivo());
		event.setAccion(action);
		event.setUsuario(evidence.getUsuario());
		event.setValorNuevo(evidence.getNombreOriginal());
		event.setNota(evidence.getTipoContenido() + " · " + evidence.getTamano() + " bytes");
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
