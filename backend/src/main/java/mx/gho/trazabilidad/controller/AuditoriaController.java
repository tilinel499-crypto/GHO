package mx.gho.trazabilidad.controller;

import mx.gho.trazabilidad.dto.response.EventoOperativoResponse;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.data.domain.PageRequest;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/auditoria")
public class AuditoriaController {
	private final EventoOperativoRepository repository;

	public AuditoriaController(EventoOperativoRepository repository) {
		this.repository = repository;
	}

	@GetMapping
	@PreAuthorize("hasRole('Administrador')")
	public List<EventoOperativoResponse> findEvents(
			@RequestParam(required = false) String entidadTipo,
			@RequestParam(required = false) String entidadId,
			@RequestParam(required = false) String accion,
			@RequestParam(required = false) String usuario,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime desde,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime hasta,
			@RequestParam(defaultValue = "100") int limite) {
		if (desde != null && hasta != null && desde.isAfter(hasta)) {
			throw new org.springframework.web.server.ResponseStatusException(
					org.springframework.http.HttpStatus.BAD_REQUEST, "El inicio del periodo debe ser anterior al fin");
		}
		int boundedLimit = Math.max(1, Math.min(limite, 500));
		return repository.buscarEventos(blankToNull(entidadTipo), blankToNull(entidadId), blankToNull(accion),
				blankToNull(usuario), desde, hasta,
				PageRequest.of(0, boundedLimit)).getContent().stream().map(EventoOperativoResponse::from).toList();
	}

	private String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}
}
