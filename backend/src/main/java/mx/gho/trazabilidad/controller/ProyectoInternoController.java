package mx.gho.trazabilidad.controller;

import jakarta.validation.Valid;
import mx.gho.trazabilidad.dto.request.AgregarDependenciasTareaRequest;
import mx.gho.trazabilidad.dto.request.ActualizarTareaProyectoRequest;
import mx.gho.trazabilidad.dto.request.CambiarEstadoProyectoRequest;
import mx.gho.trazabilidad.dto.request.CrearProyectoRequest;
import mx.gho.trazabilidad.dto.request.CrearTareaProyectoRequest;
import mx.gho.trazabilidad.dto.response.ProyectoInternoResponse;
import mx.gho.trazabilidad.dto.response.TareaProyectoResponse;
import mx.gho.trazabilidad.entity.DependenciaTareaProyecto;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.ProyectoInterno;
import mx.gho.trazabilidad.entity.TareaProyecto;
import mx.gho.trazabilidad.repository.DependenciaTareaProyectoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.repository.ProyectoInternoRepository;
import mx.gho.trazabilidad.repository.TareaProyectoRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@RestController
@RequestMapping("/api/proyectos")
@PreAuthorize("isAuthenticated()")
public class ProyectoInternoController {
	private static final Set<String> PROJECT_STATES = Set.of("Planeacion", "Activo", "Pausado", "Finalizado");
	private static final Set<String> TASK_STATES = Set.of("Pendiente", "En proceso", "Bloqueada", "Finalizada");
	private static final Set<String> PRIORITIES = Set.of("Baja", "Media", "Alta", "Critica", "Crítica");

	private final ProyectoInternoRepository projectRepository;
	private final TareaProyectoRepository taskRepository;
	private final DependenciaTareaProyectoRepository dependencyRepository;
	private final OrdenTrabajoRepository workOrderRepository;
	private final EventoOperativoRepository eventRepository;
	private final TerminalRepository terminalRepository;
	private final TerminalAccessService terminalAccessService;

	public ProyectoInternoController(ProyectoInternoRepository projectRepository,
			TareaProyectoRepository taskRepository, DependenciaTareaProyectoRepository dependencyRepository,
			OrdenTrabajoRepository workOrderRepository, EventoOperativoRepository eventRepository,
			TerminalRepository terminalRepository, TerminalAccessService terminalAccessService) {
		this.projectRepository = projectRepository;
		this.taskRepository = taskRepository;
		this.dependencyRepository = dependencyRepository;
		this.workOrderRepository = workOrderRepository;
		this.eventRepository = eventRepository;
		this.terminalRepository = terminalRepository;
		this.terminalAccessService = terminalAccessService;
	}

	@GetMapping
	@Transactional(readOnly = true)
	public List<ProyectoInternoResponse> findAll(Authentication authentication) {
		List<ProyectoInterno> projects = projectRepository.findAllByOrderByFechaActualizacionDesc();
		if (hasGlobalAccess(authentication)) {
			return projects.stream().map(this::toProjectResponse).toList();
		}
		Set<Long> terminalIds = terminalAccessService.requireUserTerminals(authentication.getName()).stream()
				.map(terminal -> terminal.getId()).collect(java.util.stream.Collectors.toSet());
		return projects.stream()
				.filter(project -> project.getTerminal() != null && terminalIds.contains(project.getTerminal().getId()))
				.map(this::toProjectResponse).toList();
	}

	@GetMapping("/{id}/tareas")
	@Transactional(readOnly = true)
	public List<TareaProyectoResponse> findTasks(@PathVariable Long id, Authentication authentication) {
		requireProjectAccess(id, authentication);
		return taskRepository.findByProyecto_IdOrderByFechaCreacionAsc(id).stream()
				.map(this::toTaskResponse).toList();
	}

	@GetMapping("/{id}/ordenes-trabajo")
	@Transactional(readOnly = true)
	public List<mx.gho.trazabilidad.dto.response.OrdenTrabajoResponse> findLinkedWorkOrders(@PathVariable Long id, Authentication authentication) {
		requireProjectAccess(id, authentication);
		List<Long> workOrderIds = taskRepository.findByProyecto_IdOrderByFechaCreacionAsc(id).stream()
				.map(TareaProyecto::getOrdenTrabajoId).filter(java.util.Objects::nonNull).distinct().toList();
		return workOrderRepository.findByIdInOrderByVencimientoAsc(workOrderIds).stream()
				.map(order -> {
					List<EventoOperativo> events = eventRepository.findByEntidadTipoAndEntidadIdOrderByFechaDesc(
							"ORDEN_TRABAJO", String.valueOf(order.getId()));
					return mx.gho.trazabilidad.dto.response.OrdenTrabajoResponse.from(order, events);
				}).toList();
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	@Transactional
	public ProyectoInternoResponse createProject(@Valid @RequestBody CrearProyectoRequest body,
			Authentication authentication) {
		if (body.fechaInicio() != null && body.fechaLimite() != null && body.fechaLimite().isBefore(body.fechaInicio())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La fecha límite no puede ser anterior a la fecha de inicio");
		}
		ProyectoInterno project = new ProyectoInterno();
		project.setNombre(body.nombre().trim());
		project.setObjetivo(trimToNull(body.objetivo()));
		project.setResponsable(body.responsable().trim());
		project.setEstado("Planeacion");
		project.setFechaInicio(body.fechaInicio());
		project.setFechaLimite(body.fechaLimite());
		project.setTerminal(resolveProjectTerminal(body.terminalId(), authentication));
		ProyectoInterno saved = projectRepository.save(project);
		recordEvent("PROYECTO", saved.getId(), "CREADO", null, saved.getEstado(), saved.getNombre(), authentication.getName());
		return toProjectResponse(saved);
	}

	@PatchMapping("/{id}/estado")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	@Transactional
	public ProyectoInternoResponse updateProjectState(@PathVariable Long id,
			@Valid @RequestBody CambiarEstadoProyectoRequest body, Authentication authentication) {
		ProyectoInterno project = requireProjectAccess(id, authentication);
		if (!PROJECT_STATES.contains(body.estado())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de proyecto no válido");
		}
		if ("Finalizado".equals(body.estado()) && taskRepository.existsByProyecto_IdAndEstadoNot(id, "Finalizada")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Finaliza todas las tareas antes de cerrar el proyecto");
		}
		String previous = project.getEstado();
		project.setEstado(body.estado());
		ProyectoInterno saved = projectRepository.save(project);
		recordEvent("PROYECTO", saved.getId(), "ESTADO_ACTUALIZADO", previous, saved.getEstado(),
				saved.getNombre(), authentication.getName());
		return toProjectResponse(saved);
	}

	@PostMapping("/{projectId}/tareas")
	@ResponseStatus(HttpStatus.CREATED)
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	@Transactional
	public TareaProyectoResponse createTask(@PathVariable Long projectId,
			@Valid @RequestBody CrearTareaProyectoRequest body, Authentication authentication) {
		ProyectoInterno project = requireProjectAccess(projectId, authentication);
		if ("Finalizado".equals(project.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se pueden agregar tareas a un proyecto finalizado");
		}
		if (!PRIORITIES.contains(body.prioridad())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad de tarea no válida");
		}
		TareaProyecto parent = body.tareaPadreId() == null ? null : requireTask(body.tareaPadreId());
		if (parent != null && !parent.getProyecto().getId().equals(projectId)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La subtarea debe pertenecer al mismo proyecto");
		}
		if (body.ordenTrabajoId() != null) requireAvailableWorkOrder(body.ordenTrabajoId());
		TareaProyecto task = new TareaProyecto();
		task.setProyecto(project);
		task.setTareaPadre(parent);
		task.setOrdenTrabajoId(body.ordenTrabajoId());
		task.setTitulo(body.titulo().trim());
		task.setDescripcion(trimToNull(body.descripcion()));
		task.setResponsable(body.responsable().trim());
		task.setPrioridad(body.prioridad());
		task.setEstado("Pendiente");
		task.setFechaLimite(body.fechaLimite());
		task = taskRepository.saveAndFlush(task);
		addDependencies(task, body.dependencias() == null ? List.of() : body.dependencias());
		recordEvent("TAREA_PROYECTO", task.getId(), "CREADA", null, task.getEstado(), task.getTitulo(), authentication.getName());
		return toTaskResponse(task);
	}

	@PatchMapping("/tareas/{id}")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	@Transactional
	public TareaProyectoResponse updateTask(@PathVariable Long id,
			@Valid @RequestBody ActualizarTareaProyectoRequest body, Authentication authentication) {
		TareaProyecto task = requireTask(id);
		requireProjectAccess(task.getProyecto().getId(), authentication);
		if (!TASK_STATES.contains(body.estado())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de tarea no válido");
		}
		if (!PRIORITIES.contains(body.prioridad())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad de tarea no válida");
		}
		if ("Finalizada".equals(body.estado())) validateCanFinish(task);
		if (body.ordenTrabajoId() != null && !body.ordenTrabajoId().equals(task.getOrdenTrabajoId())) {
			requireAvailableWorkOrder(body.ordenTrabajoId());
		}
		String previousState = task.getEstado();
		task.setTitulo(body.titulo().trim());
		task.setDescripcion(trimToNull(body.descripcion()));
		task.setResponsable(body.responsable().trim());
		task.setPrioridad(body.prioridad());
		task.setEstado(body.estado());
		task.setFechaLimite(body.fechaLimite());
		task.setOrdenTrabajoId(body.ordenTrabajoId());
		TareaProyecto saved = taskRepository.save(task);
		if (!previousState.equals(saved.getEstado())) {
			recordEvent("TAREA_PROYECTO", saved.getId(), "ESTADO_ACTUALIZADO",
					previousState, saved.getEstado(), saved.getTitulo(), authentication.getName());
		}
		return toTaskResponse(saved);
	}

	@PutMapping("/tareas/{id}/dependencias")
	@PreAuthorize("hasAnyRole('Administrador','Supervisor','Tecnico','Coordinador','Jefe')")
	@Transactional
	public TareaProyectoResponse setTaskDependencies(@PathVariable Long id,
			@Valid @RequestBody AgregarDependenciasTareaRequest body, Authentication authentication) {
		TareaProyecto task = requireTask(id);
		requireProjectAccess(task.getProyecto().getId(), authentication);
		dependencyRepository.deleteAll(dependencyRepository.findByTarea_Id(id));
		addDependencies(task, body.dependencias());
		recordEvent("TAREA_PROYECTO", id, "DEPENDENCIAS_ACTUALIZADAS", null, null,
				"Dependencias: " + body.dependencias(), authentication.getName());
		return toTaskResponse(task);
	}

	private void addDependencies(TareaProyecto task, List<Long> prerequisiteIds) {
		Set<Long> uniqueIds = new HashSet<>(prerequisiteIds);
		if (uniqueIds.size() != prerequisiteIds.size()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La lista contiene dependencias repetidas");
		}
		for (Long prerequisiteId : uniqueIds) {
			TareaProyecto prerequisite = requireTask(prerequisiteId);
			if (!task.getProyecto().getId().equals(prerequisite.getProyecto().getId())) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Las dependencias deben pertenecer al mismo proyecto");
			}
			if (task.getId().equals(prerequisiteId) || reachesTask(prerequisiteId, task.getId(), new HashSet<>())) {
				throw new ResponseStatusException(HttpStatus.CONFLICT, "La dependencia crearía un ciclo entre tareas");
			}
			if (!dependencyRepository.existsByTarea_IdAndPrerrequisito_Id(task.getId(), prerequisiteId)) {
				DependenciaTareaProyecto dependency = new DependenciaTareaProyecto();
				dependency.setTarea(task);
				dependency.setPrerrequisito(prerequisite);
				dependencyRepository.save(dependency);
			}
		}
	}

	private boolean reachesTask(Long currentId, Long targetId, Set<Long> visited) {
		if (!visited.add(currentId)) return false;
		if (currentId.equals(targetId)) return true;
		return dependencyRepository.findByTarea_Id(currentId).stream()
				.anyMatch(dependency -> reachesTask(dependency.getPrerrequisito().getId(), targetId, visited));
	}

	private void validateCanFinish(TareaProyecto task) {
		if (taskRepository.existsByProyecto_IdAndTareaPadre_IdAndEstadoNot(
				task.getProyecto().getId(), task.getId(), "Finalizada")) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Finaliza las subtareas antes de cerrar esta tarea");
		}
		boolean blockedByPrerequisite = dependencyRepository.findByTarea_Id(task.getId()).stream()
				.anyMatch(dependency -> !"Finalizada".equals(dependency.getPrerrequisito().getEstado()));
		if (blockedByPrerequisite) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "Completa las tareas prerrequisito antes de cerrar esta tarea");
		}
	}

	private void requireAvailableWorkOrder(Long workOrderId) {
		if (!workOrderRepository.existsById(workOrderId)) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden de trabajo no encontrada");
		}
		if (taskRepository.existsByOrdenTrabajoId(workOrderId)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La orden de trabajo ya está vinculada a otra tarea");
		}
	}

	private ProyectoInterno requireProjectAccess(Long id, Authentication authentication) {
		ProyectoInterno project = projectRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Proyecto no encontrado"));
		if (hasGlobalAccess(authentication)) return project;
		if (project.getTerminal() == null
				|| terminalAccessService.requireUserTerminals(authentication.getName()).stream()
						.noneMatch(terminal -> terminal.getId().equals(project.getTerminal().getId()))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN, "No tienes acceso a este proyecto.");
		}
		return project;
	}

	private TareaProyecto requireTask(Long id) {
		return taskRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Tarea no encontrada"));
	}

	private ProyectoInternoResponse toProjectResponse(ProyectoInterno project) {
		List<TareaProyecto> tasks = taskRepository.findByProyecto_IdOrderByFechaCreacionAsc(project.getId());
		long completed = tasks.stream().filter(task -> "Finalizada".equals(task.getEstado())).count();
		return ProyectoInternoResponse.from(project, tasks.size(), completed);
	}

	private TareaProyectoResponse toTaskResponse(TareaProyecto task) {
		return TareaProyectoResponse.from(task, dependencyRepository.findByTarea_Id(task.getId()));
	}

	private boolean hasGlobalAccess(Authentication authentication) {
		Set<String> authorities = authentication.getAuthorities().stream()
				.map(authority -> authority.getAuthority())
				.collect(java.util.stream.Collectors.toSet());
		return authorities.contains("ROLE_Administrador")
				|| (authorities.contains("ROLE_Gerente") && authorities.contains("ROLE_Supervisor"));
	}

	private mx.gho.trazabilidad.entity.Terminal resolveProjectTerminal(Long terminalId,
			Authentication authentication) {
		if (terminalId == null) {
			if (hasGlobalAccess(authentication)) return null;
			List<mx.gho.trazabilidad.entity.Terminal> assigned =
					terminalAccessService.requireUserTerminals(authentication.getName());
			if (assigned.size() != 1) {
				throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
						"Selecciona una terminal para crear el proyecto.");
			}
			return assigned.get(0);
		}
		mx.gho.trazabilidad.entity.Terminal terminal = terminalRepository.findById(terminalId)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada."));
		if (!hasGlobalAccess(authentication)
				&& terminalAccessService.requireUserTerminals(authentication.getName()).stream()
						.noneMatch(assigned -> assigned.getId().equals(terminal.getId()))) {
			throw new ResponseStatusException(HttpStatus.FORBIDDEN,
					"No tienes acceso a la terminal seleccionada.");
		}
		return terminal;
	}

	private String trimToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private void recordEvent(String type, Long id, String action, String previous, String next,
			String note, String username) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo(type);
		event.setEntidadId(String.valueOf(id));
		event.setAccion(action);
		event.setUsuario(username);
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventRepository.save(event);
	}
}
