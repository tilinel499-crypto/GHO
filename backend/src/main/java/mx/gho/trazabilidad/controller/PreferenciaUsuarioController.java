package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.GuardarPreferenciaRequest;
import mx.gho.trazabilidad.dto.response.PreferenciaUsuarioResponse;
import mx.gho.trazabilidad.entity.PreferenciaUsuario;
import mx.gho.trazabilidad.repository.PreferenciaUsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@RestController
@RequestMapping("/api/preferencias")
@PreAuthorize("isAuthenticated()")
public class PreferenciaUsuarioController {
	private static final Set<String> TYPES = Set.of("FAVORITO", "FILTRO", "EXPORTACION", "BORRADOR");
	private final PreferenciaUsuarioRepository repository;

	public PreferenciaUsuarioController(PreferenciaUsuarioRepository repository) {
		this.repository = repository;
	}

	@GetMapping
	public List<PreferenciaUsuarioResponse> findAll(Authentication authentication,
			@RequestParam(required = false) String tipo) {
		List<PreferenciaUsuario> preferences = tipo == null
				? repository.findByUsuarioOrderByTipoAscClaveAsc(authentication.getName())
				: repository.findByUsuarioAndTipoOrderByClaveAsc(authentication.getName(), normalizeType(tipo));
		return preferences.stream().map(PreferenciaUsuarioResponse::from).toList();
	}

	@PutMapping
	@Transactional
	public PreferenciaUsuarioResponse save(@Valid @RequestBody GuardarPreferenciaRequest request,
			Authentication authentication) {
		String type = normalizeType(request.tipo());
		String key = request.clave().trim();
		PreferenciaUsuario preference = repository.findByUsuarioAndTipoAndClave(authentication.getName(), type, key)
				.orElseGet(PreferenciaUsuario::new);
		preference.setUsuario(authentication.getName());
		preference.setTipo(type);
		preference.setClave(key);
		preference.setValor(request.valor());
		preference.setActualizado(LocalDateTime.now());
		return PreferenciaUsuarioResponse.from(repository.save(preference));
	}

	@DeleteMapping("/{tipo}/{clave}")
	@Transactional
	public ResponseEntity<Void> delete(@PathVariable String tipo, @PathVariable String clave, Authentication authentication) {
		repository.deleteByUsuarioAndTipoAndClave(authentication.getName(), normalizeType(tipo), clave);
		return ResponseEntity.noContent().build();
	}

	private String normalizeType(String value) {
		String normalized = value == null ? "" : value.trim().toUpperCase(Locale.ROOT);
		if (!TYPES.contains(normalized)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Tipo de preferencia no válido");
		}
		return normalized;
	}
}
