package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.GuardarOpcionCatalogoRequest;
import mx.gho.trazabilidad.dto.response.OpcionCatalogoResponse;
import mx.gho.trazabilidad.entity.OpcionCatalogo;
import mx.gho.trazabilidad.repository.OpcionCatalogoRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.text.Normalizer;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/catalogos")
@PreAuthorize("isAuthenticated()")
public class OpcionCatalogoController {
	private static final Set<String> CATALOGS = Set.of(
			"disco.marca",
			"disco.modelo",
			"disco.proveedor",
			"incidencia.tipo",
			"incidencia.ubicacion",
			"intervencion.actividad",
			"intervencion.resultado",
			"proveedor.tipo",
			"infraestructura.proveedor",
			"infraestructura.ubicacion"
	);

	private final OpcionCatalogoRepository repository;

	public OpcionCatalogoController(OpcionCatalogoRepository repository) {
		this.repository = repository;
	}

	@GetMapping("/{catalogo}/opciones")
	@Transactional(readOnly = true)
	public List<OpcionCatalogoResponse> findOptions(@PathVariable String catalogo) {
		String normalizedCatalog = normalizeCatalog(catalogo);
		return repository.findByCatalogoOrderByValorAsc(normalizedCatalog).stream()
				.map(OpcionCatalogoResponse::from)
				.toList();
	}

	@PostMapping("/{catalogo}/opciones")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public ResponseEntity<OpcionCatalogoResponse> createOption(
			@PathVariable String catalogo,
			@Valid @RequestBody GuardarOpcionCatalogoRequest request,
			Authentication authentication) {
		String normalizedCatalog = normalizeCatalog(catalogo);
		String value = request.valor().trim().replaceAll("\\s+", " ");
		String normalizedValue = normalizeValue(value);

		var existing = repository.findByCatalogoAndValorNormalizado(normalizedCatalog, normalizedValue);
		if (existing.isPresent()) {
			return ResponseEntity.ok(OpcionCatalogoResponse.from(existing.get()));
		}

		OpcionCatalogo option = new OpcionCatalogo();
		option.setCatalogo(normalizedCatalog);
		option.setValor(value);
		option.setValorNormalizado(normalizedValue);
		option.setCreadaPor(authentication.getName());
		option.setFechaCreacion(LocalDateTime.now());
		return ResponseEntity.status(HttpStatus.CREATED)
				.body(OpcionCatalogoResponse.from(repository.save(option)));
	}

	private String normalizeCatalog(String value) {
		String normalized = value == null ? "" : value.trim().toLowerCase(Locale.ROOT);
		if (!CATALOGS.contains(normalized)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Catálogo no habilitado para opciones personalizadas");
		}
		return normalized;
	}

	private String normalizeValue(String value) {
		return Normalizer.normalize(value, Normalizer.Form.NFD)
				.replaceAll("\\p{M}+", "")
				.toLowerCase(Locale.ROOT);
	}
}
