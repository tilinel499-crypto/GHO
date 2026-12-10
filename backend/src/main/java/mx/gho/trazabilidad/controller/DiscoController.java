package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.DiscoRequest;
import mx.gho.trazabilidad.dto.request.ProgramarRevisionRequest;
import mx.gho.trazabilidad.dto.request.ActualizarCicloVidaRequest;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.EventoOperativoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.service.DiscoService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

@RestController
@RequestMapping("/api/discos")
public class DiscoController {
	private static final Set<String> LIFECYCLE_STAGES = Set.of(
			"Disponible", "Asignado", "Pendiente de revisión", "En revisión",
			"Con incidencia", "En reparación", "Retirado");
	private static final Map<String, Set<String>> LIFECYCLE_TRANSITIONS = Map.of(
			"Disponible", Set.of("Asignado", "Pendiente de revisión", "Con incidencia", "Retirado"),
			"Asignado", Set.of("Disponible", "Pendiente de revisión", "En revisión", "Con incidencia", "En reparación", "Retirado"),
			"Pendiente de revisión", Set.of("Asignado", "En revisión", "Con incidencia", "Retirado"),
			"En revisión", Set.of("Asignado", "Disponible", "Con incidencia", "En reparación", "Retirado"),
			"Con incidencia", Set.of("Asignado", "En reparación", "Retirado"),
			"En reparación", Set.of("Asignado", "Disponible", "Con incidencia", "Retirado"),
			"Retirado", Set.of());

	private final DiscoService discoService;
	private final EventoOperativoRepository eventoRepository;
	private final DiscoRepository discoRepository;
	private final ReservaInventarioRepository reservationRepository;

	public DiscoController(DiscoService discoService, EventoOperativoRepository eventoRepository,
			DiscoRepository discoRepository, ReservaInventarioRepository reservationRepository) {
		this.discoService = discoService;
		this.eventoRepository = eventoRepository;
		this.discoRepository = discoRepository;
		this.reservationRepository = reservationRepository;
	}

	@GetMapping
	public List<DiscoResponse> findAll() {
		return discoService.findAll().stream().map(DiscoResponse::from).toList();
	}

	@GetMapping("/{id}")
	public DiscoResponse findById(@PathVariable Long id) {
		return DiscoResponse.from(requireDisk(id));
	}

	@GetMapping("/{id}/eventos")
	public List<EventoOperativoResponse> findEvents(@PathVariable Long id) {
		requireDisk(id);
		return eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(id))
				.stream().map(EventoOperativoResponse::from).toList();
	}

	@PostMapping
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public ResponseEntity<DiscoResponse> create(@Valid @RequestBody DiscoRequest request, Authentication authentication) {
		ensureUniqueFields(request, null);
		Disco saved = discoService.save(toEntity(request));
		recordEvent(saved.getId(), "DISCO_REGISTRADO", null, saved.getClave(), "Registro inicial del disco", authentication.getName());
		var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
		return ResponseEntity.created(location).body(DiscoResponse.from(saved));
	}

	@PostMapping("/importar")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public List<DiscoResponse> importDisks(@Valid @RequestBody List<@Valid DiscoRequest> requests,
			Authentication authentication) {
		if (requests == null || requests.isEmpty() || requests.size() > 250) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La importación debe contener entre 1 y 250 discos");
		}
		Set<String> keys = new HashSet<>();
		Set<String> serials = new HashSet<>();
		for (DiscoRequest request : requests) {
			String key = request.clave().trim().toLowerCase(java.util.Locale.ROOT);
			if (!keys.add(key)) throw new ResponseStatusException(HttpStatus.CONFLICT, "La importación contiene claves duplicadas");
			if (request.numeroSerie() != null && !request.numeroSerie().isBlank()) {
				String serial = request.numeroSerie().trim().toLowerCase(java.util.Locale.ROOT);
				if (!serials.add(serial)) throw new ResponseStatusException(HttpStatus.CONFLICT, "La importación contiene números de serie duplicados");
			}
			ensureUniqueFields(request, null);
		}

		List<DiscoResponse> responses = new ArrayList<>(requests.size());
		for (DiscoRequest request : requests) {
			Disco saved = discoService.save(toEntity(request));
			recordImportEvent(saved, authentication.getName());
			responses.add(DiscoResponse.from(saved));
		}
		return responses;
	}

	@PutMapping("/{id}")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public DiscoResponse update(@PathVariable Long id, @Valid @RequestBody DiscoRequest request, Authentication authentication) {
		Disco before = requireDiskForUpdate(id);
		if (reservationRepository.existsByDiscoIdAndEstado(id, "ACTIVA")
				&& (hasText(request.terminal()) || hasText(request.unidad())
						|| !java.util.Objects.equals(before.getEstado(), request.estado()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva antes de cambiar la asignación o el estado del disco");
		}
		if ("Retirado".equals(lifecycleStage(before))
				&& (!"Retirado".equalsIgnoreCase(request.estado()) && !"Destruido".equalsIgnoreCase(request.estado())
						|| hasText(request.terminal()) || hasText(request.unidad()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Un disco retirado no puede reactivarse ni reasignarse desde la ficha");
		}
		Map<String, String> previousValues = values(before);
		ensureUniqueFields(request, id);
		Disco updated = discoService.update(id, toEntity(request));
		recordChangedFields(previousValues, updated, authentication.getName());
		return DiscoResponse.from(updated);
	}

	@PatchMapping("/{id}/programacion")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	public DiscoResponse scheduleReview(@PathVariable Long id, @Valid @RequestBody ProgramarRevisionRequest request,
			Authentication authentication) {
		Disco disk = requireDisk(id);
		String previousDate = disk.getFechaProximaRevision() == null ? null : disk.getFechaProximaRevision().toString();
		disk.setFechaProximaRevision(request.proximaRevision());
		disk.setResponsableRevision(request.responsable().trim());
		Disco saved = discoService.update(id, disk);

		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(saved.getId()));
		event.setAccion("REVISION_REPROGRAMADA");
		event.setUsuario(authentication.getName());
		event.setValorAnterior(previousDate);
		event.setValorNuevo(request.proximaRevision().toString());
		event.setNota(request.motivo().trim());
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
		return DiscoResponse.from(saved);
	}

	@PatchMapping("/{id}/ciclo-vida")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public DiscoResponse updateLifecycle(@PathVariable Long id, @Valid @RequestBody ActualizarCicloVidaRequest request,
			Authentication authentication) {
		Disco disk = requireDiskForUpdate(id);
		if (!LIFECYCLE_STAGES.contains(request.etapa())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La etapa del ciclo de vida no es válida");
		}
		String currentStage = lifecycleStage(disk);
		if (currentStage.equals(request.etapa())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco ya está en esa etapa");
		}
		if ("Retirado".equals(currentStage)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Un disco retirado no admite nuevas transiciones");
		}
		if (reservationRepository.existsByDiscoIdAndEstado(id, "ACTIVA")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva antes de cambiar la etapa del disco");
		}
		if (!LIFECYCLE_TRANSITIONS.getOrDefault(currentStage, Set.of()).contains(request.etapa())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La transición de ciclo de vida no está permitida");
		}
		if ("Retirado".equals(request.etapa()) && authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.noneMatch(role -> role.equals("ROLE_Administrador") || role.equals("ROLE_Supervisor"))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "El retiro definitivo requiere autorización de Supervisor o Administrador");
		}
		if (request.discoSustitutoId() != null && !"Retirado".equals(request.etapa())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El disco sustituto solo se registra al retirar el disco");
		}
		if (request.discoSustitutoId() != null) {
			if (request.discoSustitutoId().equals(id)) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El disco no puede sustituirse a sí mismo");
			}
			requireDisk(request.discoSustitutoId());
		}

		disk.setEtapaCicloVida(request.etapa());
		disk.setFechaInicioEtapa(LocalDateTime.now());
		if ("Retirado".equals(request.etapa())) {
			disk.setEstado("Retirado");
			disk.setActivo(false);
			disk.setFechaRetiro(LocalDate.now());
			disk.setMotivoRetiro(request.motivo().trim());
			disk.setDiscoSustitutoId(request.discoSustitutoId());
			disk.setUnidadClave(null);
			disk.setUnidadActual(null);
			disk.setTerminalActual(null);
			disk.setTerminalNombre(null);
			disk.setGrabador(null);
			disk.setRack(null);
			disk.setBahia(null);
		}
		Disco saved = discoService.update(id, disk);
		recordEvent(saved.getId(), "CICLO_VIDA_ACTUALIZADO", currentStage, saved.getEtapaCicloVida(),
				request.motivo().trim(), authentication.getName());
		return DiscoResponse.from(saved);
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasRole('Administrador')")
	@Transactional
	public ResponseEntity<Void> delete(@PathVariable Long id, Authentication authentication) {
		Disco disk = requireDisk(id);
		recordEvent(id, "DISCO_ELIMINADO", disk.getClave(), null, "El registro del disco fue eliminado", authentication.getName());
		discoService.delete(id);
		return ResponseEntity.noContent().build();
	}

	private Disco requireDisk(Long id) {
		Disco disk = discoService.findById(id);
		if (disk == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado");
		return disk;
	}

	private Disco requireDiskForUpdate(Long id) {
		return discoRepository.findByIdForUpdate(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
	}

	private String lifecycleStage(Disco disk) {
		if (disk.getEtapaCicloVida() != null) return disk.getEtapaCicloVida();
		if ("Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) return "Retirado";
		if (disk.getUnidadClave() != null || disk.getTerminalNombre() != null) return "Asignado";
		return "Disponible";
	}

	private Disco toEntity(DiscoRequest request) {
		Disco disk = new Disco();
		disk.setClave(request.clave().trim());
		disk.setMarca(request.marca());
		disk.setModelo(request.modelo());
		disk.setCapacidadGb(request.capacidadGb());
		disk.setNumeroSerie(blankToNull(request.numeroSerie()));
		disk.setUnidadClave(blankToNull(request.unidad()));
		disk.setTerminalNombre(blankToNull(request.terminal()));
		disk.setEdificio(request.edificio());
		disk.setCuarto(request.cuarto());
		disk.setRack(request.rack());
		disk.setGrabador(request.dvr());
		disk.setBahia(request.bahia());
		disk.setFechaCompra(request.fechaCompra());
		disk.setFechaInstalacion(request.fechaInstalacion());
		disk.setFechaGarantia(request.fechaGarantia());
		disk.setVidaUtilAnios(request.vidaUtilAnios());
		disk.setFechaRetiro(request.fechaRetiro());
		disk.setMotivoRetiro(request.motivoRetiro());
		disk.setEstado(request.estado().trim());
		disk.setTemperaturaC(request.temperaturaC());
		disk.setHorasUso(request.horasUso());
		disk.setEstadoSmart(request.smart());
		disk.setSectoresDanados(request.sectoresDanados());
		disk.setFechaUltimaRevision(request.ultimaRevision());
		disk.setFechaProximaRevision(request.proximaRevision());
		disk.setPeriodoRevisionDias(request.periodoRevisionDias());
		disk.setResponsableRevision(request.responsableRevision());
		disk.setResultadoRevision(request.resultadoRevision());
		disk.setProveedor(request.proveedor());
		disk.setFactura(request.factura());
		disk.setCostoCompra(request.costoCompra());
		disk.setObservaciones(request.observaciones());
		return disk;
	}

	private String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private boolean hasText(String value) {
		return value != null && !value.isBlank();
	}

	private void recordImportEvent(Disco disk, String username) {
		recordEvent(disk.getId(), "IMPORTACION_CSV", null, disk.getClave(), "Registro creado mediante importación CSV controlada", username);
	}

	private void recordChangedFields(Map<String, String> previousValues, Disco after, String username) {
		Map<String, String> currentValues = values(after);
		for (Map.Entry<String, String> entry : currentValues.entrySet()) {
			String previous = previousValues.get(entry.getKey());
			if (!Objects.equals(previous, entry.getValue())) {
				recordEvent(after.getId(), "CAMPO_ACTUALIZADO", previous, entry.getValue(), entry.getKey(), username);
			}
		}
	}

	private Map<String, String> values(Disco disk) {
		Map<String, String> values = new LinkedHashMap<>();
		values.put("clave", disk.getClave());
		values.put("numeroSerie", disk.getNumeroSerie());
		values.put("marca", disk.getMarca());
		values.put("modelo", disk.getModelo());
		values.put("capacidadGb", auditValue(disk.getCapacidadGb()));
		values.put("estado", disk.getEstado());
		values.put("unidad", disk.getUnidadClave());
		values.put("terminal", disk.getTerminalNombre());
		values.put("edificio", disk.getEdificio());
		values.put("cuarto", disk.getCuarto());
		values.put("rack", disk.getRack());
		values.put("dvr", disk.getGrabador());
		values.put("bahia", disk.getBahia());
		values.put("fechaCompra", auditValue(disk.getFechaCompra()));
		values.put("fechaInstalacion", auditValue(disk.getFechaInstalacion()));
		values.put("fechaGarantia", auditValue(disk.getFechaGarantia()));
		values.put("vidaUtilAnios", auditValue(disk.getVidaUtilAnios()));
		values.put("fechaRetiro", auditValue(disk.getFechaRetiro()));
		values.put("motivoRetiro", disk.getMotivoRetiro());
		values.put("temperaturaC", auditValue(disk.getTemperaturaC()));
		values.put("horasUso", auditValue(disk.getHorasUso()));
		values.put("smart", disk.getEstadoSmart());
		values.put("sectoresDanados", auditValue(disk.getSectoresDanados()));
		values.put("ultimaRevision", auditValue(disk.getFechaUltimaRevision()));
		values.put("proximaRevision", auditValue(disk.getFechaProximaRevision()));
		values.put("periodoRevisionDias", auditValue(disk.getPeriodoRevisionDias()));
		values.put("responsableRevision", disk.getResponsableRevision());
		values.put("resultadoRevision", disk.getResultadoRevision());
		values.put("proveedor", disk.getProveedor());
		values.put("factura", disk.getFactura());
		values.put("costoCompra", auditValue(disk.getCostoCompra()));
		values.put("observaciones", disk.getObservaciones());
		return values;
	}

	private String auditValue(Object value) {
		return value == null ? "" : value.toString();
	}

	private void recordEvent(Long diskId, String action, String before, String after, String note, String username) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(diskId));
		event.setAccion(action);
		event.setUsuario(username);
		event.setValorAnterior(before);
		event.setValorNuevo(after);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}

	private void ensureUniqueFields(DiscoRequest request, Long currentId) {
		Disco duplicateClave = discoRepository.findByClaveIgnoreCase(request.clave().trim()).orElse(null);
		if (duplicateClave != null && !duplicateClave.getId().equals(currentId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe un disco con esa clave");
		}
		if (request.numeroSerie() != null && !request.numeroSerie().isBlank()) {
			Disco duplicateSerial = discoRepository.findByNumeroSerieIgnoreCase(request.numeroSerie().trim()).orElse(null);
			if (duplicateSerial != null && !duplicateSerial.getId().equals(currentId)) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya existe un disco con ese número de serie");
			}
		}
	}
}
