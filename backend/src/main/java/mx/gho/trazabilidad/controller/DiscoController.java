package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import mx.gho.trazabilidad.dto.request.DiscoRequest;
import mx.gho.trazabilidad.dto.request.ActualizacionMasivaDiscosRequest;
import mx.gho.trazabilidad.dto.request.EliminarDiscoRequest;
import mx.gho.trazabilidad.dto.request.ImportacionComparativaRequest;
import mx.gho.trazabilidad.dto.request.ProgramarRevisionRequest;
import mx.gho.trazabilidad.dto.request.RegistrarDiscoConIdentificadorRequest;
import mx.gho.trazabilidad.dto.request.RegistroRapidoDiscoRequest;
import mx.gho.trazabilidad.dto.request.CrearIdentificadorDiscoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarCicloVidaRequest;
import mx.gho.trazabilidad.dto.request.RestaurarVersionDiscoRequest;
import mx.gho.trazabilidad.dto.response.DiscoPapeleraResponse;
import mx.gho.trazabilidad.dto.response.DiscoResponse;
import mx.gho.trazabilidad.dto.response.DiscoUbicacionResponse;
import mx.gho.trazabilidad.dto.response.DiscoVersionResponse;
import mx.gho.trazabilidad.dto.response.EventoOperativoResponse;
import mx.gho.trazabilidad.dto.response.RegistroRapidoDiscoResponse;
import mx.gho.trazabilidad.dto.response.ValidacionIdentificadorDiscoResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.VersionDisco;
import mx.gho.trazabilidad.entity.ValidacionIdentificadorDisco;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.IdentificadorDiscoRepository;
import mx.gho.trazabilidad.repository.ReservaInventarioRepository;
import mx.gho.trazabilidad.repository.VersionDiscoRepository;
import mx.gho.trazabilidad.repository.ValidacionIdentificadorDiscoRepository;
import mx.gho.trazabilidad.service.DiscoService;
import mx.gho.trazabilidad.service.IdentificadorDiscoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import mx.gho.trazabilidad.serviceImpl.TerminalDefaultService;
import mx.gho.trazabilidad.serviceImpl.NotificacionOperativaService;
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
import java.util.Locale;
import java.util.UUID;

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
	private final IdentificadorDiscoService identificadorService;
	private final EventoOperativoRepository eventoRepository;
	private final DiscoRepository discoRepository;
	private final GrabadorRepository grabadorRepository;
	private final ReservaInventarioRepository reservationRepository;
	private final VersionDiscoRepository versionRepository;
	private final IdentificadorDiscoRepository identificadorRepository;
	private final ValidacionIdentificadorDiscoRepository validacionRepository;
	private final ObjectMapper objectMapper;
	private final TerminalAccessService terminalAccessService;
	private final TerminalDefaultService terminalDefaultService;
	private final NotificacionOperativaService notificationService;

	public DiscoController(DiscoService discoService, IdentificadorDiscoService identificadorService,
			EventoOperativoRepository eventoRepository,
			DiscoRepository discoRepository, GrabadorRepository grabadorRepository,
			ReservaInventarioRepository reservationRepository,
			VersionDiscoRepository versionRepository, IdentificadorDiscoRepository identificadorRepository,
			ValidacionIdentificadorDiscoRepository validacionRepository, ObjectMapper objectMapper,
			TerminalAccessService terminalAccessService, TerminalDefaultService terminalDefaultService,
			NotificacionOperativaService notificationService) {
		this.discoService = discoService;
		this.identificadorService = identificadorService;
		this.eventoRepository = eventoRepository;
		this.discoRepository = discoRepository;
		this.grabadorRepository = grabadorRepository;
		this.reservationRepository = reservationRepository;
		this.versionRepository = versionRepository;
		this.identificadorRepository = identificadorRepository;
		this.validacionRepository = validacionRepository;
		this.objectMapper = objectMapper;
		this.terminalAccessService = terminalAccessService;
		this.terminalDefaultService = terminalDefaultService;
		this.notificationService = notificationService;
	}

	@GetMapping
	public List<DiscoResponse> findAll(Authentication authentication) {
		if (hasGlobalReadAccess(authentication)) {
			return discoService.findAll().stream().map(DiscoResponse::from).toList();
		}
		var terminals = terminalAccessService.requireUserTerminals(authentication.getName());
		return discoService.findAll().stream()
				.filter(disk -> terminals.stream().anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal)))
				.map(DiscoResponse::from).toList();
	}

	@GetMapping("/ubicaciones")
	@PreAuthorize("isAuthenticated()")
	public List<DiscoUbicacionResponse> findLocations(Authentication authentication) {
		boolean globalAccess = hasGlobalAccess(authentication);
		List<Terminal> terminals = globalAccess ? List.of() : terminalAccessService.requireUserTerminals(authentication.getName());
		return discoService.findAll().stream()
				.filter(disk -> !disk.isEliminado())
				.filter(disk -> globalAccess || terminals.stream()
						.anyMatch(terminal -> terminalAccessService.canAccessDisk(disk, terminal)))
				.map(DiscoUbicacionResponse::from)
				.toList();
	}

	@GetMapping("/papelera")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public List<DiscoPapeleraResponse> findTrash() {
		return discoRepository.findByEliminadoTrueOrderByFechaEliminacionDesc().stream()
				.map(DiscoPapeleraResponse::from).toList();
	}

	@GetMapping("/{id}")
	public DiscoResponse findById(@PathVariable Long id, Authentication authentication) {
		Disco disk = requireDisk(id);
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), hasGlobalReadAccess(authentication));
		return DiscoResponse.from(disk);
	}

	@GetMapping("/{id}/eventos")
	public List<EventoOperativoResponse> findEvents(@PathVariable Long id, Authentication authentication) {
		Disco disk = requireDisk(id);
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), hasGlobalReadAccess(authentication));
		return eventoRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc("DISCO", String.valueOf(id))
				.stream().map(EventoOperativoResponse::from).toList();
	}

	@GetMapping("/{id}/versiones")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public List<DiscoVersionResponse> findVersions(@PathVariable Long id) {
		if (discoRepository.findById(id).isEmpty()) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado");
		}
		return versionRepository.findByDiscoIdOrderByFechaDesc(id).stream().map(DiscoVersionResponse::from).toList();
	}

	@PutMapping("/{id}/restaurar")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public DiscoResponse restoreVersion(@PathVariable Long id, @Valid @RequestBody RestaurarVersionDiscoRequest request,
			Authentication authentication) {
		Disco disk = requireDiskForUpdate(id);
		VersionDisco version = versionRepository.findByIdAndDiscoId(request.versionId(), id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La versión no pertenece a este disco"));
		DiscoResponse snapshot;
		try {
			snapshot = objectMapper.readValue(version.getSnapshotJson(), DiscoResponse.class);
		} catch (JsonProcessingException exception) {
			throw new IllegalStateException("No se pudo leer la versión guardada del disco", exception);
		}
		String before = disk.getMarca() + " · " + disk.getModelo() + " · " + disk.getCapacidadGb();
		disk.setMarca(snapshot.marca());
		disk.setModelo(snapshot.modelo());
		disk.setCapacidadGb(snapshot.capacidadGb());
		disk.setTipoDisco(snapshot.tipoDisco() == null ? "HDD" : snapshot.tipoDisco());
		disk.setFechaCompra(snapshot.fechaCompra());
		disk.setFechaInstalacion(snapshot.fechaInstalacion());
		disk.setFechaGarantia(snapshot.fechaGarantia());
		disk.setVidaUtilAnios(snapshot.vidaUtilAnios());
		disk.setProveedor(snapshot.proveedor());
		disk.setFactura(snapshot.factura());
		disk.setCostoCompra(snapshot.costoCompra());
		disk.setObservaciones(snapshot.observaciones());
		Disco saved = discoRepository.save(disk);
		String after = saved.getMarca() + " · " + saved.getModelo() + " · " + saved.getCapacidadGb();
		recordEvent(id, "VERSION_ADMINISTRATIVA_RESTAURADA", before, after, request.motivo().trim(), authentication.getName());
		saveVersion(saved, authentication.getName(), "Restauración: " + request.motivo().trim());
		return DiscoResponse.from(saved);
	}

	@PostMapping
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public ResponseEntity<DiscoResponse> create(@Valid @RequestBody DiscoRequest request, Authentication authentication) {
		boolean globalAccess = hasGlobalAccess(authentication);
		List<Terminal> assignedTerminals = globalAccess ? List.of()
				: terminalAccessService.requireUserTerminals(authentication.getName());
		Terminal assignedTerminal = null;
		String targetTerminal = request.terminal();
		if (!globalAccess) {
			String requestedTerminal = targetTerminal;
			assignedTerminal = requestedTerminal == null ? assignedTerminals.get(0)
					: assignedTerminals.stream()
							.filter(terminal -> terminal.getNombre().equalsIgnoreCase(requestedTerminal.trim()))
							.findFirst()
							.orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
									"Solo puedes registrar discos para tus terminales asignadas."));
			if (requestedTerminal != null && !assignedTerminal.getNombre().equalsIgnoreCase(requestedTerminal.trim())) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN,
						"Solo puedes registrar discos para tu terminal asignada.");
			}
			targetTerminal = assignedTerminal.getNombre();
		}
		terminalAccessService.requireNewDiskTerminal(targetTerminal, request.unidad(),
				authentication.getName(), globalAccess);
		requireRecorderAccess(request.grabadorId(), authentication);
		ensureUniqueFields(request, null);
		Disco disk = toEntity(request);
		if (assignedTerminal != null) {
			disk.setTerminalActual(assignedTerminal);
			disk.setTerminalNombre(assignedTerminal.getNombre());
		}
		Disco saved = discoService.save(disk);
		identificadorService.registrarCanonicos(saved.getId(), saved.getClave(), saved.getNumeroSerie(), authentication.getName());
		recordEvent(saved.getId(), "DISCO_REGISTRADO", null, diskSummary(saved),
				"Registro inicial del disco", authentication.getName());
		saveVersion(saved, authentication.getName(), "Registro inicial");
		var location = ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(saved.getId()).toUri();
		return ResponseEntity.created(location).body(DiscoResponse.from(saved));
	}

	@PostMapping("/registrar-con-identificador")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public ResponseEntity<DiscoResponse> createWithIdentifier(
			@Valid @RequestBody RegistrarDiscoConIdentificadorRequest request, Authentication authentication) {
		DiscoRequest diskRequest = request.disco();
		ensureUniqueFields(diskRequest, null);
		Disco saved = discoService.save(toEntity(diskRequest));
		identificadorService.registrarCanonicos(saved.getId(), saved.getClave(), saved.getNumeroSerie(), authentication.getName());
		recordEvent(saved.getId(), "DISCO_REGISTRADO", null, diskSummary(saved),
				"Registro inicial con identificador físico", authentication.getName());
		saveVersion(saved, authentication.getName(), "Registro inicial");
		identificadorService.registrar(saved.getId(), request.identificador(), authentication.getName());
		var location = ServletUriComponentsBuilder.fromCurrentContextPath()
				.path("/api/discos/{id}").buildAndExpand(saved.getId()).toUri();
		return ResponseEntity.created(location).body(DiscoResponse.from(saved));
	}

	@PostMapping("/registro-rapido")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public ResponseEntity<RegistroRapidoDiscoResponse> quickRegister(
			@Valid @RequestBody RegistroRapidoDiscoRequest request, Authentication authentication) {
		String label = request.identificador().trim();
		String normalizedLabel = IdentificadorDiscoService.normalizar(label);
		boolean reportDiscrepancy = Boolean.TRUE.equals(request.reportarDiscrepancia());
		var existingIdentifier = identificadorRepository.findByValorNormalizado(normalizedLabel);
		if (existingIdentifier.isPresent()) {
			Disco existingDisk = existingIdentifier.get().getDisco();
			if (existingDisk.isEliminado()
					|| (reportDiscrepancy && hasConflictingDetails(existingDisk, request))) {
				ValidacionIdentificadorDisco validation = createIdentifierValidation(existingDisk, label, request,
						authentication.getName());
				return ResponseEntity.status(HttpStatus.ACCEPTED).body(new RegistroRapidoDiscoResponse(
						"PENDIENTE_VALIDACION", DiscoResponse.from(existingDisk), validation.getId(),
						validation.getFechaRegistro(), "El identificador ya existe y requiere revisión; no se creó otro disco."));
			}
			return ResponseEntity.ok(new RegistroRapidoDiscoResponse(
					"EXISTENTE", DiscoResponse.from(existingDisk), null, LocalDateTime.now(),
					"El identificador ya pertenece a un disco registrado; no se creó otro."));
		}

		String serial = blankToNull(request.numeroSerie());
		String identifierType = request.tipoIdentificador() == null || request.tipoIdentificador().isBlank()
				? "ETIQUETA" : request.tipoIdentificador().trim().toUpperCase(Locale.ROOT);
		if (serial == null && "SERIE_FISICA".equals(identifierType)) {
			serial = label;
		}
		if (serial != null) {
			Disco existingSerialDisk = discoRepository.findByNumeroSerieIgnoreCase(serial).orElse(null);
			if (existingSerialDisk != null) {
				if (reportDiscrepancy) {
					ValidacionIdentificadorDisco validation = createIdentifierValidation(existingSerialDisk, label,
							request, authentication.getName());
					return ResponseEntity.status(HttpStatus.ACCEPTED).body(new RegistroRapidoDiscoResponse(
							"PENDIENTE_VALIDACION", DiscoResponse.from(existingSerialDisk), validation.getId(),
							validation.getFechaRegistro(), "El número de serie ya pertenece a otro registro; el alta quedó pendiente de validación."));
				}
				return ResponseEntity.ok(new RegistroRapidoDiscoResponse(
						"EXISTENTE", DiscoResponse.from(existingSerialDisk), null, LocalDateTime.now(),
						"El número de serie ya pertenece a un disco registrado; no se creó otro."));
			}
		}

		Disco disk = new Disco();
		disk.setClave("PENDIENTE-" + UUID.randomUUID());
		disk.setMarca(request.marca().trim());
		disk.setModelo(request.modelo().trim());
		disk.setNumeroSerie(serial);
		Terminal diskTerminal = terminalDefaultService.resolveForDisk(request.terminal());
		disk.setTerminalActual(diskTerminal);
		disk.setTerminalNombre(diskTerminal == null
				? (hasText(request.terminal()) ? request.terminal().trim() : TerminalDefaultService.DEFAULT_TERMINAL_NAME)
				: diskTerminal.getNombre());
		disk.setEstado("Nuevo");
		disk.setEtapaCicloVida("Disponible");
		disk.setFechaInicioEtapa(LocalDateTime.now());
		Disco saved = discoRepository.saveAndFlush(disk);
		String generatedKey = String.format(Locale.ROOT, "HDO-%06d", saved.getId());
		if (discoRepository.findByClaveIgnoreCase(generatedKey).isPresent()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"No se pudo generar una clave HDO única. Solicita apoyo a Administración.");
		}
		saved.setClave(generatedKey);
		saved = discoRepository.saveAndFlush(saved);
		identificadorService.registrarCanonicos(saved.getId(), saved.getClave(), saved.getNumeroSerie(),
				authentication.getName());
		identificadorService.registrar(saved.getId(),
				new CrearIdentificadorDiscoRequest(identifierType, label), authentication.getName());
		recordEvent(saved.getId(), "DISCO_REGISTRADO_RAPIDO", null, diskSummary(saved),
				"Registro móvil con identificador físico " + label, authentication.getName());
		saveVersion(saved, authentication.getName(), "Registro rápido desde móvil");
		return ResponseEntity.status(HttpStatus.CREATED).body(new RegistroRapidoDiscoResponse(
				"CREADO", DiscoResponse.from(saved), null, saved.getFechaCreacion(),
				"Disco registrado correctamente."));
	}

	@GetMapping("/identificadores/validaciones")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	public List<ValidacionIdentificadorDiscoResponse> pendingIdentifierValidations() {
		return validacionRepository.findByEstadoOrderByFechaRegistroDesc("PENDIENTE")
				.stream().map(ValidacionIdentificadorDiscoResponse::from).toList();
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
			identificadorService.registrarCanonicos(saved.getId(), saved.getClave(), saved.getNumeroSerie(), authentication.getName());
			recordImportEvent(saved, authentication.getName());
			saveVersion(saved, authentication.getName(), "Importación inicial");
			responses.add(DiscoResponse.from(saved));
		}
		return responses;
	}

	@PostMapping("/importar/comparar/aplicar")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public List<DiscoResponse> applyComparedImport(@Valid @RequestBody ImportacionComparativaRequest request,
			Authentication authentication) {
		int total = request.nuevos().size() + request.actualizaciones().size();
		if (total == 0 || total > 250) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"La importación comparativa debe incluir entre 1 y 250 registros");
		}
		Set<String> incomingKeys = new HashSet<>();
		Set<String> incomingSerials = new HashSet<>();
		for (DiscoRequest newDisk : request.nuevos()) {
			String key = newDisk.clave().trim().toLowerCase(java.util.Locale.ROOT);
			if (!incomingKeys.add(key)) throw new ResponseStatusException(HttpStatus.CONFLICT, "El archivo contiene claves repetidas");
			if (hasText(newDisk.numeroSerie())
					&& !incomingSerials.add(newDisk.numeroSerie().trim().toLowerCase(java.util.Locale.ROOT))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "El archivo contiene números de serie repetidos");
			}
			ensureUniqueFields(newDisk, null);
		}

		List<Long> updateIds = request.actualizaciones().stream().map(ImportacionComparativaRequest.Actualizacion::discoId)
				.sorted().toList();
		if (new HashSet<>(updateIds).size() != updateIds.size()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El archivo propone actualizar un disco más de una vez");
		}
		Map<Long, Disco> lockedDisks = new LinkedHashMap<>();
		for (Long id : updateIds) lockedDisks.put(id, requireDiskForUpdate(id));
		for (ImportacionComparativaRequest.Actualizacion update : request.actualizaciones()) {
			Disco disk = lockedDisks.get(update.discoId());
			DiscoRequest incoming = update.disco();
			if (!disk.getClave().equalsIgnoreCase(incoming.clave().trim())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"La clave de control de un registro existente no puede cambiarse durante la importación");
			}
			String incomingKey = incoming.clave().trim().toLowerCase(java.util.Locale.ROOT);
			if (!incomingKeys.add(incomingKey)) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "El archivo mezcla altas y actualizaciones con claves repetidas");
			}
			if (hasText(incoming.numeroSerie())
					&& !incomingSerials.add(incoming.numeroSerie().trim().toLowerCase(java.util.Locale.ROOT))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "El archivo contiene números de serie repetidos");
			}
			ensureUniqueFields(incoming, disk.getId());
			boolean locationChanged = changed(incoming.terminal(), disk.getTerminalNombre())
					|| changed(incoming.unidad(), disk.getUnidadClave());
			boolean statusChanged = changed(incoming.estado(), disk.getEstado());
			if ((locationChanged || statusChanged)
					&& reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Libera las reservas activas antes de actualizar ubicación o estado por importación");
			}
			if ("Retirado".equals(lifecycleStage(disk))
					&& (!"Retirado".equalsIgnoreCase(incoming.estado()) && !"Destruido".equalsIgnoreCase(incoming.estado())
							|| hasText(incoming.terminal()) || hasText(incoming.unidad()))) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "Un disco retirado no puede reactivarse ni reasignarse por importación");
			}
		}

		List<DiscoResponse> responses = new ArrayList<>(total);
		for (DiscoRequest newDisk : request.nuevos()) {
			Disco saved = discoService.save(toEntity(newDisk));
			identificadorService.registrarCanonicos(saved.getId(), saved.getClave(), saved.getNumeroSerie(), authentication.getName());
			recordImportEvent(saved, authentication.getName());
			saveVersion(saved, authentication.getName(), "Alta mediante importación comparativa");
			responses.add(DiscoResponse.from(saved));
		}
		for (ImportacionComparativaRequest.Actualizacion update : request.actualizaciones()) {
			Disco before = lockedDisks.get(update.discoId());
			saveVersion(before, authentication.getName(), "Antes de importación comparativa");
			Map<String, String> previousValues = values(before);
			Disco updated = discoService.update(before.getId(), toEntity(update.disco()));
			identificadorService.registrarCanonicos(updated.getId(), updated.getClave(), updated.getNumeroSerie(), authentication.getName());
			recordChangedFields(previousValues, updated, authentication.getName());
			recordEvent(updated.getId(), "DISCO_ACTUALIZADO_POR_IMPORTACION", null, updated.getClave(),
					request.motivo().trim(), authentication.getName());
			saveVersion(updated, authentication.getName(), "Importación comparativa: " + request.motivo().trim());
			responses.add(DiscoResponse.from(updated));
		}
		return responses;
	}

	@PostMapping("/actualizacion-masiva")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public List<DiscoResponse> updateDisksInBulk(
			@Valid @RequestBody ActualizacionMasivaDiscosRequest request, Authentication authentication) {
		if (!request.hasChanges()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona al menos un campo para actualizar");
		}
		if ("Retirado".equals(request.estado()) || "Destruido".equals(request.estado())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Usa el flujo de ciclo de vida para retirar un disco; la baja no se realiza en una edición masiva");
		}
		if (new HashSet<>(request.discoIds()).size() != request.discoIds().size()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La selección contiene discos repetidos");
		}

		List<Long> ids = request.discoIds().stream().sorted().toList();
		List<Disco> disks = ids.stream().map(this::requireDiskForUpdate).toList();
		Map<Long, Map<String, String>> previousValues = new LinkedHashMap<>();
		for (Disco disk : disks) {
			terminalAccessService.requireDiskLocationFieldsUnchanged(disk, request.terminal(), request.unidad(),
					authentication.getName(), hasGlobalAccess(authentication));
			boolean locationChanged = changed(request.terminal(), disk.getTerminalNombre())
					|| changed(request.unidad(), disk.getUnidadClave());
			boolean statusChanged = changed(request.estado(), disk.getEstado());
			if ((locationChanged || statusChanged)
					&& reservationRepository.existsByDiscoIdAndEstado(disk.getId(), "ACTIVA")) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Libera las reservas activas antes de cambiar ubicación o estado en una edición masiva");
			}
			if ("Retirado".equals(lifecycleStage(disk))
					&& statusChanged && !"Retirado".equals(request.estado()) && !"Destruido".equals(request.estado())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Un disco retirado no puede reactivarse mediante edición masiva");
			}
			previousValues.put(disk.getId(), values(disk));
		}

		for (Disco disk : disks) {
			saveVersion(disk, authentication.getName(), "Antes de edición masiva: " + request.motivo().trim());
			applyBulkUpdate(disk, request);
			recordBulkChangedFields(previousValues.get(disk.getId()), disk, request.motivo().trim(),
					authentication.getName());
			saveVersion(disk, authentication.getName(), "Edición masiva: " + request.motivo().trim());
		}
		return disks.stream().map(DiscoResponse::from).toList();
	}

	@PutMapping("/{id}")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public DiscoResponse update(@PathVariable Long id, @Valid @RequestBody DiscoRequest request, Authentication authentication) {
		Disco before = requireDiskForUpdate(id);
		terminalAccessService.requireDiskLocationUnchanged(before, request.terminal(), request.unidad(),
				authentication.getName(), hasGlobalAccess(authentication));
		requireRecorderAccess(request.grabadorId(), authentication);
		if (reservationRepository.existsByDiscoIdAndEstado(id, "ACTIVA")
				&& (hasText(request.terminal()) || hasText(request.unidad())
						|| changed(request.ubicacionResguardo(), before.getUbicacionResguardo())
						|| !java.util.Objects.equals(before.getEstado(), request.estado()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva antes de cambiar la asignación o el estado del disco");
		}
		if (changed(request.ubicacionResguardo(), before.getUbicacionResguardo())
				&& !hasGlobalAccess(authentication)) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"Solo Supervisión o Administración puede corregir manualmente la ubicación de resguardo");
		}
		if (changed(request.ubicacionResguardo(), before.getUbicacionResguardo())
				&& hasText(request.ubicacionResguardo())
				&& (before.getUnidadActual() != null || hasText(before.getUnidadClave()) || hasText(request.unidad()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"La ubicación de resguardo solo se actualiza cuando el disco no está asignado a un autobús");
		}
		if ("Retirado".equals(lifecycleStage(before))
				&& (!"Retirado".equalsIgnoreCase(request.estado()) && !"Destruido".equalsIgnoreCase(request.estado())
						|| hasText(request.terminal()) || hasText(request.unidad()))) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Un disco retirado no puede reactivarse ni reasignarse desde la ficha");
		}
		Map<String, String> previousValues = values(before);
		ensureUniqueFields(request, id);
		saveVersion(before, authentication.getName(), "Antes de editar la ficha");
		Disco updated = discoService.update(id, toEntity(request, false));
		identificadorService.registrarCanonicos(updated.getId(), updated.getClave(), updated.getNumeroSerie(), authentication.getName());
		recordChangedFields(previousValues, updated, authentication.getName());
		saveVersion(updated, authentication.getName(), "Ficha actualizada");
		return DiscoResponse.from(updated);
	}

	@PatchMapping("/{id}/programacion")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public DiscoResponse scheduleReview(@PathVariable Long id, @Valid @RequestBody ProgramarRevisionRequest request,
			Authentication authentication) {
		Disco disk = requireDisk(id);
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), hasGlobalAccess(authentication));
		saveVersion(disk, authentication.getName(), "Antes de reprogramar revisión");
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
		saveVersion(saved, authentication.getName(), "Revisión reprogramada");
		return DiscoResponse.from(saved);
	}

	@PatchMapping("/{id}/ciclo-vida")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico')")
	@Transactional
	public DiscoResponse updateLifecycle(@PathVariable Long id, @Valid @RequestBody ActualizarCicloVidaRequest request,
			Authentication authentication) {
		Disco disk = requireDiskForUpdate(id);
		terminalAccessService.requireDiskAccess(disk, authentication.getName(), hasGlobalAccess(authentication));
		saveVersion(disk, authentication.getName(), "Antes de cambiar ciclo de vida");
		if (!LIFECYCLE_STAGES.contains(request.etapa())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La etapa del ciclo de vida no es válida");
		}
		if ("Retirado".equals(request.etapa())) {
			if (disk.getUnidadActual() != null || hasText(disk.getUnidadClave())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Registra primero la baja del disco desde Operación diaria para conservar el autobús y el resguardo");
			}
			if (!hasText(disk.getUbicacionResguardo())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"Captura la ubicación de resguardo en la ficha del disco antes de retirarlo");
			}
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
			disk.setGrabadorActual(null);
			disk.setRack(null);
			disk.setBahia(null);
		}
		Disco saved = discoService.update(id, disk);
		recordEvent(saved.getId(), "CICLO_VIDA_ACTUALIZADO", currentStage, saved.getEtapaCicloVida(),
				request.motivo().trim(), authentication.getName());
		saveVersion(saved, authentication.getName(), "Ciclo de vida: " + request.motivo().trim());
		return DiscoResponse.from(saved);
	}

	@DeleteMapping("/{id}")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public ResponseEntity<Void> delete(@PathVariable Long id, @Valid @RequestBody EliminarDiscoRequest request,
			Authentication authentication) {
		Disco disk = requireDiskForUpdate(id);
		if (reservationRepository.existsByDiscoIdAndEstado(id, "ACTIVA")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Libera la reserva activa antes de enviar el disco a papelera");
		}
		saveVersion(disk, authentication.getName(), "Antes de enviar a papelera");
		disk.setEliminado(true);
		disk.setFechaEliminacion(LocalDateTime.now());
		disk.setEliminadoPor(authentication.getName());
		disk.setMotivoEliminacion(request.motivo().trim());
		discoRepository.save(disk);
		recordEvent(id, "DISCO_ENVIADO_A_PAPELERA", disk.getClave(), null, request.motivo().trim(), authentication.getName());
		return ResponseEntity.noContent().build();
	}

	@PostMapping("/{id}/restaurar-papelera")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor')")
	@Transactional
	public DiscoResponse restoreFromTrash(@PathVariable Long id, Authentication authentication) {
		Disco disk = discoRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!disk.isEliminado()) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco no está en la papelera");
		}
		disk.setEliminado(false);
		disk.setFechaEliminacion(null);
		disk.setEliminadoPor(null);
		disk.setMotivoEliminacion(null);
		Disco restored = discoRepository.save(disk);
		recordEvent(id, "DISCO_RESTAURADO_DE_PAPELERA", null, restored.getClave(),
				"Registro restaurado sin modificar su ciclo de vida", authentication.getName());
		saveVersion(restored, authentication.getName(), "Restaurado desde papelera");
		return DiscoResponse.from(restored);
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

	private void saveVersion(Disco disk, String username, String reason) {
		VersionDisco version = new VersionDisco();
		version.setDisco(disk);
		try {
			version.setSnapshotJson(objectMapper.writeValueAsString(DiscoResponse.from(disk)));
		} catch (JsonProcessingException exception) {
			throw new IllegalStateException("No se pudo guardar la versión del disco", exception);
		}
		version.setUsuario(username);
		version.setMotivo(reason);
		version.setFecha(LocalDateTime.now());
		versionRepository.save(version);
	}

	private String lifecycleStage(Disco disk) {
		if (disk.getEtapaCicloVida() != null) return disk.getEtapaCicloVida();
		if ("Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) return "Retirado";
		if (disk.getUnidadClave() != null || disk.getTerminalNombre() != null) return "Asignado";
		return "Disponible";
	}

	private Disco toEntity(DiscoRequest request) {
		return toEntity(request, true);
	}

	private Disco toEntity(DiscoRequest request, boolean isNewDisk) {
		Disco disk = new Disco();
		if (hasText(request.ubicacionResguardo()) && hasText(request.unidad())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"Un disco no puede tener al mismo tiempo una unidad asignada y una ubicación de resguardo");
		}
		disk.setClave(request.clave().trim());
		disk.setMarca(request.marca());
		disk.setModelo(request.modelo());
		disk.setCapacidadGb(request.capacidadGb());
		disk.setTipoDisco(request.tipoDisco() == null ? "HDD" : request.tipoDisco());
		disk.setNumeroSerie(blankToNull(request.numeroSerie()));
		disk.setUnidadClave(blankToNull(request.unidad()));
		disk.setTerminalNombre(blankToNull(request.terminal()));
		disk.setUbicacionResguardo(request.ubicacionResguardo() == null ? null : request.ubicacionResguardo().trim());
		disk.setEdificio(request.edificio());
		disk.setCuarto(request.cuarto());
		disk.setRack(request.rack());
		if (request.grabadorId() != null) {
			Grabador recorder = grabadorRepository.findById(request.grabadorId())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El grabador seleccionado no existe"));
			disk.setGrabadorActual(recorder);
			disk.setGrabador(recorderLabel(recorder));
			disk.setBahia(request.bahia().trim());
			if (!hasText(request.terminal()) && recorder.getTerminal() != null) {
				disk.setTerminalNombre(recorder.getTerminal().getNombre());
			}
		} else {
			disk.setGrabadorActual(null);
			disk.setGrabador(request.dvr());
			disk.setBahia(request.bahia());
		}
		if (isNewDisk) {
			Terminal diskTerminal = terminalDefaultService.resolveForDisk(disk.getTerminalNombre());
			if (diskTerminal != null) {
				disk.setTerminalActual(diskTerminal);
				disk.setTerminalNombre(diskTerminal.getNombre());
			}
		}
		disk.setFechaCompra(request.fechaCompra());
		disk.setFechaInstalacion(request.fechaInstalacion());
		disk.setFechaGarantia(request.fechaGarantia());
		disk.setVidaUtilAnios(request.vidaUtilAnios());
		disk.setFechaRetiro(request.fechaRetiro());
		disk.setMotivoRetiro(request.motivoRetiro());
		disk.setEstado(request.estado().trim());
		if (isNewDisk) {
			boolean retired = "Retirado".equalsIgnoreCase(disk.getEstado())
					|| "Destruido".equalsIgnoreCase(disk.getEstado());
			boolean assigned = hasText(disk.getUnidadClave()) || disk.getGrabadorActual() != null
					|| hasText(disk.getGrabador());
			disk.setEtapaCicloVida(retired ? "Retirado" : assigned ? "Asignado" : "Disponible");
			disk.setFechaInicioEtapa(LocalDateTime.now());
		}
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

	private boolean hasConflictingDetails(Disco disk, RegistroRapidoDiscoRequest request) {
		return !sameRequiredValue(request.marca(), disk.getMarca())
				|| !sameRequiredValue(request.modelo(), disk.getModelo())
				|| !sameRequiredValue(request.terminal(), disk.getTerminalNombre())
				|| hasOptionalConflict(request.numeroSerie(), disk.getNumeroSerie());
	}

	private boolean sameRequiredValue(String requested, String existing) {
		return existing != null && requested.trim().equalsIgnoreCase(existing.trim());
	}

	private boolean hasOptionalConflict(String requested, String existing) {
		return hasText(requested) && hasText(existing)
				&& !requested.trim().equalsIgnoreCase(existing.trim());
	}

	private ValidacionIdentificadorDisco createIdentifierValidation(Disco existingDisk, String identifier,
			RegistroRapidoDiscoRequest request, String username) {
		ValidacionIdentificadorDisco validation = new ValidacionIdentificadorDisco();
		validation.setIdentificador(identifier);
		validation.setDiscoExistente(existingDisk);
		validation.setMarcaPropuesta(request.marca().trim());
		validation.setModeloPropuesto(request.modelo().trim());
		validation.setNumeroSeriePropuesto(blankToNull(request.numeroSerie()));
		validation.setTerminalPropuesta(request.terminal().trim());
		validation.setReportadoPor(username);
		ValidacionIdentificadorDisco saved = validacionRepository.save(validation);
		recordEvent(existingDisk.getId(), "VALIDACION_IDENTIFICADOR_PENDIENTE", null, identifier,
				"Datos propuestos: " + request.marca().trim() + " " + request.modelo().trim()
						+ " · terminal " + request.terminal().trim(),
				username);
		return saved;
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
		values.put("tipoDisco", disk.getTipoDisco());
		values.put("estado", disk.getEstado());
		values.put("unidad", disk.getUnidadClave());
		values.put("terminal", disk.getTerminalNombre());
		values.put("ubicacionResguardo", disk.getUbicacionResguardo());
		values.put("terminalPropietaria", disk.getTerminalPropietaria());
		values.put("edificio", disk.getEdificio());
		values.put("cuarto", disk.getCuarto());
		values.put("rack", disk.getRack());
		values.put("dvr", disk.getGrabador());
		values.put("grabadorId", auditValue(disk.getGrabadorActual() == null ? null : disk.getGrabadorActual().getId()));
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

	private boolean hasGlobalAccess(Authentication authentication) {
		return hasRole(authentication, "Administrador");
	}

	private boolean hasGlobalReadAccess(Authentication authentication) {
		return mx.gho.trazabilidad.security.RoleScopeAccess.hasGlobalOperationalAccess(authentication);
	}

	private boolean hasRole(Authentication authentication, String role) {
		return authentication.getAuthorities().stream()
				.map(GrantedAuthority::getAuthority)
				.anyMatch(authority -> authority.equals("ROLE_" + role));
	}

	private void requireRecorderAccess(Long recorderId, Authentication authentication) {
		if (recorderId == null) return;
		Grabador recorder = grabadorRepository.findById(recorderId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El grabador seleccionado no existe"));
		terminalAccessService.requireRecorderAccess(recorder, authentication.getName(), hasGlobalAccess(authentication));
	}

	private boolean changed(String requested, String current) {
		return requested != null && !Objects.equals(requested.isBlank() ? null : requested.trim(), current);
	}

	private void applyBulkUpdate(Disco disk, ActualizacionMasivaDiscosRequest request) {
		if (request.terminal() != null) disk.setTerminalNombre(blankToNull(request.terminal()));
		if (request.unidad() != null) disk.setUnidadClave(blankToNull(request.unidad()));
		if (request.edificio() != null) disk.setEdificio(blankToNull(request.edificio()));
		if (request.cuarto() != null) disk.setCuarto(blankToNull(request.cuarto()));
		if (request.rack() != null) disk.setRack(blankToNull(request.rack()));
		if (request.dvr() != null || request.bahia() != null) {
			disk.setGrabadorActual(null);
			if (request.dvr() != null) disk.setGrabador(blankToNull(request.dvr()));
			if (request.bahia() != null) disk.setBahia(blankToNull(request.bahia()));
		}
		if (request.estado() != null) disk.setEstado(request.estado());
		if (request.responsableRevision() != null) disk.setResponsableRevision(blankToNull(request.responsableRevision()));
		if (request.proveedor() != null) disk.setProveedor(blankToNull(request.proveedor()));
		if (request.factura() != null) disk.setFactura(blankToNull(request.factura()));
		if (request.vidaUtilAnios() != null) disk.setVidaUtilAnios(request.vidaUtilAnios());
		if (request.costoCompra() != null) disk.setCostoCompra(request.costoCompra());
		if (request.fechaCompra() != null) disk.setFechaCompra(request.fechaCompra());
		if (request.fechaInstalacion() != null) disk.setFechaInstalacion(request.fechaInstalacion());
		if (request.fechaGarantia() != null) disk.setFechaGarantia(request.fechaGarantia());
	}

	private void recordBulkChangedFields(Map<String, String> previousValues, Disco after, String reason, String username) {
		Map<String, String> currentValues = values(after);
		for (Map.Entry<String, String> entry : currentValues.entrySet()) {
			String previous = previousValues.get(entry.getKey());
			if (!Objects.equals(previous, entry.getValue())) {
				recordEvent(after.getId(), "EDICION_MASIVA", previous, entry.getValue(),
						reason + " · Campo: " + entry.getKey(), username);
			}
		}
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
		EventoOperativo savedEvent = eventoRepository.save(event);
		if ("DISCO_REGISTRADO".equals(action) || "DISCO_REGISTRADO_RAPIDO".equals(action)) {
			Disco disk = discoRepository.findById(diskId)
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
			notificationService.notifyDiskRegistered(disk, savedEvent.getId(), username);
		}
	}

	private String diskSummary(Disco disk) {
		return String.format("%s | %s %s | %s GB %s | S/N %s | %s / bandeja %s | %s",
				disk.getClave(),
				disk.getMarca() == null ? "" : disk.getMarca(),
				disk.getModelo() == null ? "" : disk.getModelo(),
				disk.getCapacidadGb() == null ? "—" : disk.getCapacidadGb(),
				disk.getTipoDisco(),
				disk.getNumeroSerie() == null ? "No asignada" : disk.getNumeroSerie(),
				disk.getGrabador() == null ? "Sin grabador" : disk.getGrabador(),
				disk.getBahia() == null ? "—" : disk.getBahia(),
				disk.getEstado());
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
		if (request.grabadorId() != null) {
			Grabador recorder = grabadorRepository.findByIdForUpdate(request.grabadorId())
					.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "El grabador seleccionado no existe"));
			Disco currentDisk = currentId == null ? null : discoRepository.findByIdAndEliminadoFalse(currentId).orElse(null);
			boolean keepsInactiveAssignment = currentDisk != null && currentDisk.getGrabadorActual() != null
					&& currentDisk.getGrabadorActual().getId().equals(recorder.getId())
					&& Objects.equals(currentDisk.getBahia(), request.bahia() == null ? null : request.bahia().trim());
			if (!recorder.isActivo() && !keepsInactiveAssignment) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede asignar un disco a un grabador inactivo");
			}
			if (recorder.getTerminal() != null && hasText(request.terminal())
					&& !recorder.getTerminal().getNombre().equalsIgnoreCase(request.terminal().trim())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT,
						"El grabador seleccionado no pertenece a la terminal indicada");
			}
			if (request.bahia() == null || !request.bahia().trim().matches("\\d+")) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un número de bahía válido");
			}
			int bayNumber;
			try {
				bayNumber = Integer.parseInt(request.bahia().trim());
			} catch (NumberFormatException exception) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El número de bahía no es válido");
			}
			int bayCapacity = recorder.getCapacidadMaxima() == null ? 0 : recorder.getCapacidadMaxima();
			if (bayNumber < 1 || bayNumber > bayCapacity) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"La bahía debe estar dentro de la capacidad configurada del grabador (1-" + bayCapacity + ")");
			}
			String canonicalBay = String.valueOf(bayNumber);
			String label = recorderLabel(recorder);
			boolean legacySlotOccupied = currentId == null
					? discoRepository.existsByGrabadorIgnoreCaseAndBahiaIgnoreCase(label, canonicalBay)
					: discoRepository.existsByGrabadorIgnoreCaseAndBahiaIgnoreCaseAndIdNot(label, canonicalBay, currentId);
			if (legacySlotOccupied) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "Esa bandeja ya tiene un disco asociado");
			}
			boolean occupied = currentId == null
					? discoRepository.existsByGrabadorActualIdAndBahia(recorder.getId(), canonicalBay)
					: discoRepository.existsByGrabadorActualIdAndBahiaAndIdNot(recorder.getId(), canonicalBay, currentId);
			if (occupied) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "Esa bahía ya tiene un disco asociado");
			}
		}
	}

	private String recorderLabel(Grabador recorder) {
		String label = recorder.getTipo() + " " + recorder.getMarca() + " " + recorder.getModelo();
		return label.length() <= 80 ? label : label.substring(0, 80);
	}
}
