package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.CapturaQrRequest;
import mx.gho.trazabilidad.dto.response.CapturaQrAtencionResponse;
import mx.gho.trazabilidad.dto.response.CapturaQrResponse;
import mx.gho.trazabilidad.serviceImpl.CapturaQrServiceImpl;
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
@RequestMapping("/api/capturas-qr")
@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
public class CapturaQrController {

	private final CapturaQrServiceImpl capturaService;

	public CapturaQrController(CapturaQrServiceImpl capturaService) {
		this.capturaService = capturaService;
	}

	@GetMapping
	public List<CapturaQrResponse> findByDisk(@RequestParam Long discoId) {
		return capturaService.findByDisk(discoId).stream().map(CapturaQrResponse::from).toList();
	}

	@GetMapping("/atenciones")
	public List<CapturaQrAtencionResponse> findLatestReviewAttentions() {
		return capturaService.findLatestReviewAttentions();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	public CapturaQrResponse create(@Valid @RequestBody CapturaQrRequest request, Authentication authentication) {
		return CapturaQrResponse.from(capturaService.create(request, authentication.getName()));
	}
}
