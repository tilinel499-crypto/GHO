package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.ActualizarReemplazoRequest;
import mx.gho.trazabilidad.dto.request.SolicitudReemplazoRequest;
import mx.gho.trazabilidad.dto.response.SolicitudReemplazoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.SolicitudReemplazo;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.SolicitudReemplazoRepository;
import mx.gho.trazabilidad.service.DiscoService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/reemplazos")
public class SolicitudReemplazoController {
	private static final List<String> ETAPAS = List.of("Solicitud", "Aprobacion", "Asignacion", "Cambio", "Cierre");

	private final SolicitudReemplazoRepository repository;
	private final DiscoService discoService;
	private final EventoOperativoRepository eventoRepository;

	public SolicitudReemplazoController(SolicitudReemplazoRepository repository, DiscoService discoService,
			EventoOperativoRepository eventoRepository) {
		this.repository = repository;
		this.discoService = discoService;
		this.eventoRepository = eventoRepository;
	}

	@GetMapping
	@Transactional(readOnly = true)
	public List<SolicitudReemplazoResponse> findAll() {
		return repository.findAllByOrderByFechaSolicitudDesc().stream().map(SolicitudReemplazoResponse::from).toList();
	}

	@PostMapping
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public SolicitudReemplazoResponse create(@Valid @RequestBody SolicitudReemplazoRequest request,
			Authentication authentication) {
		Disco oldDisk = requireDisk(request.discoRetiradoId());
		if (repository.existsByDiscoRetirado_IdAndFechaCierreIsNull(oldDisk.getId())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco ya tiene una solicitud de reemplazo abierta");
		}
		SolicitudReemplazo replacement = new SolicitudReemplazo();
		replacement.setDiscoRetirado(oldDisk);
		replacement.setEtapa("Solicitud");
		replacement.setCausa(request.causa().trim());
		replacement.setResponsable(request.responsable().trim());
		replacement.setCostoEstimado(request.costoEstimado());
		SolicitudReemplazo saved = repository.save(replacement);
		recordEvent(oldDisk.getId(), "SOLICITUD_REEMPLAZO_CREADA", null, saved.getEtapa(), saved.getCausa(), authentication.getName());
		return SolicitudReemplazoResponse.from(saved);
	}

	@PatchMapping("/{id}/etapa")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public SolicitudReemplazoResponse updateStage(@PathVariable Long id,
			@Valid @RequestBody ActualizarReemplazoRequest request, Authentication authentication) {
		SolicitudReemplazo replacement = repository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Solicitud de reemplazo no encontrada"));
		int currentIndex = ETAPAS.indexOf(replacement.getEtapa());
		int nextIndex = ETAPAS.indexOf(request.etapa());
		if (currentIndex < 0 || nextIndex != currentIndex + 1) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La solicitud debe avanzar una etapa a la vez");
		}
		if ("Cambio".equals(request.etapa())) {
			if (request.discoNuevoId() == null) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona el disco nuevo para registrar el reemplazo");
			}
			Disco newDisk = requireDisk(request.discoNuevoId());
			if (newDisk.getId().equals(replacement.getDiscoRetirado().getId())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El disco nuevo debe ser distinto al disco retirado");
			}
			replacement.setDiscoNuevo(newDisk);
		} else if (request.discoNuevoId() != null
				&& (replacement.getDiscoNuevo() == null || !request.discoNuevoId().equals(replacement.getDiscoNuevo().getId()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco nuevo solo se puede asignar al registrar la etapa Cambio");
		}
		if ("Cierre".equals(request.etapa()) && replacement.getDiscoNuevo() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede cerrar una solicitud sin relacionar el disco nuevo");
		}
		String previousStage = replacement.getEtapa();
		replacement.setEtapa(request.etapa());
		if (request.costoReal() != null) replacement.setCostoReal(request.costoReal());
		if ("Cierre".equals(request.etapa())) replacement.setFechaCierre(LocalDateTime.now());
		SolicitudReemplazo saved = repository.save(replacement);
		String detail = saved.getDiscoRetirado().getClave()
				+ (saved.getDiscoNuevo() == null ? "" : " -> " + saved.getDiscoNuevo().getClave());
		recordEvent(saved.getDiscoRetirado().getId(), "ETAPA_REEMPLAZO_ACTUALIZADA", previousStage, saved.getEtapa(), detail, authentication.getName());
		if (saved.getDiscoNuevo() != null) {
			recordEvent(saved.getDiscoNuevo().getId(), "DISCO_RELACIONADO_A_REEMPLAZO", null, String.valueOf(saved.getId()), detail, authentication.getName());
		}
		return SolicitudReemplazoResponse.from(saved);
	}

	private Disco requireDisk(Long id) {
		Disco disk = discoService.findById(id);
		if (disk == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado");
		return disk;
	}

	private void recordEvent(Long diskId, String action, String before, String after, String note, String user) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(diskId));
		event.setAccion(action);
		event.setUsuario(user);
		event.setValorAnterior(before);
		event.setValorNuevo(after);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
