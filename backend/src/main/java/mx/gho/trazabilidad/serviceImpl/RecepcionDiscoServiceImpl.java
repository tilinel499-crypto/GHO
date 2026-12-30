package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.ActualizarEstadoRecepcionRequest;
import mx.gho.trazabilidad.dto.request.ActualizarChecklistRecepcionRequest;
import mx.gho.trazabilidad.dto.request.RecepcionDiscoRequest;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.RecepcionDisco;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RecepcionDiscoRepository;
import mx.gho.trazabilidad.service.RecepcionDiscoService;
import mx.gho.trazabilidad.serviceImpl.TerminalAccessService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class RecepcionDiscoServiceImpl implements RecepcionDiscoService {
	private static final List<String> ACTIVE_STATES = List.of("Recibido", "En revisión");
	private static final Set<String> VALID_STATES = Set.of("En revisión", "Devuelto", "Salida registrada");
	private static final Set<String> REQUIRED_CHECKLIST = Set.of("serial", "condition", "documents", "location");

	private final RecepcionDiscoRepository receptionRepository;
	private final DiscoRepository diskRepository;
	private final EventoOperativoRepository eventRepository;
	private final OperationalFeedNotifier operationalFeedNotifier;
	private final TerminalAccessService terminalAccessService;

	public RecepcionDiscoServiceImpl(RecepcionDiscoRepository receptionRepository,
			DiscoRepository diskRepository, EventoOperativoRepository eventRepository,
			OperationalFeedNotifier operationalFeedNotifier, TerminalAccessService terminalAccessService) {
		this.receptionRepository = receptionRepository;
		this.diskRepository = diskRepository;
		this.eventRepository = eventRepository;
		this.operationalFeedNotifier = operationalFeedNotifier;
		this.terminalAccessService = terminalAccessService;
	}

	@Override
	@Transactional(readOnly = true)
	public List<RecepcionDisco> findAll() {
		return receptionRepository.findAllByOrderByFechaRecepcionDesc();
	}

	@Override
	public RecepcionDisco create(RecepcionDiscoRequest request) {
		return create(request, "", true);
	}

	@Override
	public RecepcionDisco create(RecepcionDiscoRequest request, String username, boolean globalAccess) {
		Set<String> completedChecklist = new HashSet<>(request.checklist());
		if (!completedChecklist.equals(REQUIRED_CHECKLIST)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"Completa la verificación de serie, condición física, documentos y ubicación antes de registrar la recepción");
		}
		Disco disk = diskRepository.findByIdForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!globalAccess) {
			terminalAccessService.requireDiskAccess(disk, username, false);
			boolean terminalMatchesDisk = terminalAccessService.requireUserTerminals(username).stream()
					.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(request.terminal().trim())
							&& terminalAccessService.canAccessDisk(disk, terminal));
			if (!terminalMatchesDisk) {
				throw new ResponseStatusException(HttpStatus.FORBIDDEN,
						"La recepción debe registrarse en la terminal asignada al disco.");
			}
		}
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())
				|| "Retirado".equalsIgnoreCase(disk.getEtapaCicloVida())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede recibir un disco retirado o inactivo");
		}
		if (receptionRepository.existsByDiscoIdAndEstadoIn(disk.getId(), ACTIVE_STATES)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "El disco ya tiene una recepción activa");
		}

		RecepcionDisco receipt = new RecepcionDisco();
		receipt.setDisco(disk);
		receipt.setTerminal(request.terminal().trim());
		receipt.setRecibidoPor(request.recibidoPor().trim());
		receipt.setCondicionLlegada(request.condicionLlegada().trim());
		receipt.setEstado("Recibido");
		receipt.setFechaRecepcion(request.fechaRecepcion());
		receipt.setChecklist(String.join(",", REQUIRED_CHECKLIST.stream().sorted().toList()));
		RecepcionDisco saved = receptionRepository.save(receipt);
		updateLifecycle(disk, "Pendiente de revisión", request.fechaRecepcion(), saved.getRecibidoPor(),
				"Disco recibido para revisión: " + saved.getCondicionLlegada());
		recordEvent(saved, "DISCO_RECIBIDO", null, saved.getEstado(), saved.getRecibidoPor(), saved.getCondicionLlegada());
		return saved;
	}

	@Override
	public RecepcionDisco updateChecklist(Long id, ActualizarChecklistRecepcionRequest request, String user) {
		return updateChecklist(id, request, user, true);
	}

	@Override
	public RecepcionDisco updateChecklist(Long id, ActualizarChecklistRecepcionRequest request, String user,
			boolean globalAccess) {
		RecepcionDisco receipt = receptionRepository.findByIdForUpdate(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recepción no encontrada"));
		requireReceiptAccess(receipt, user, globalAccess);
		if (!ACTIVE_STATES.contains(receipt.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede modificar el checklist de una recepción concluida");
		}
		Set<String> completedChecklist = new HashSet<>(request.checklist());
		if (!REQUIRED_CHECKLIST.containsAll(completedChecklist)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El checklist contiene verificaciones desconocidas");
		}
		String previous = receipt.getChecklist() == null ? "" : receipt.getChecklist();
		receipt.setChecklist(String.join(",", completedChecklist.stream().sorted().toList()));
		RecepcionDisco saved = receptionRepository.save(receipt);
		recordEvent(saved, "RECEPCION_CHECKLIST_ACTUALIZADO", previous, saved.getChecklist(),
				user, "Checklist de recepción actualizado");
		return saved;
	}

	@Override
	public RecepcionDisco changeStatus(Long id, ActualizarEstadoRecepcionRequest request) {
		return changeStatus(id, request, "", true);
	}

	@Override
	public RecepcionDisco changeStatus(Long id, ActualizarEstadoRecepcionRequest request, String user,
			boolean globalAccess) {
		if (!VALID_STATES.contains(request.estado())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El estado de recepción no es válido");
		}
		RecepcionDisco receipt = receptionRepository.findByIdForUpdate(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Recepción no encontrada"));
		requireReceiptAccess(receipt, user, globalAccess);
		if (!ACTIVE_STATES.contains(receipt.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La recepción ya fue concluida");
		}
		if (receipt.getEstado().equals(request.estado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "La recepción ya tiene ese estado");
		}
		if (("Devuelto".equals(request.estado()) || "Salida registrada".equals(request.estado()))
				&& !new HashSet<>(receipt.getChecklist() == null || receipt.getChecklist().isBlank()
						? List.of() : List.of(receipt.getChecklist().split(","))).equals(REQUIRED_CHECKLIST)) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"No se puede concluir la recepción: faltan verificaciones obligatorias");
		}

		String previous = receipt.getEstado();
		receipt.setEstado(request.estado());
		if ("Devuelto".equals(request.estado()) || "Salida registrada".equals(request.estado())) {
			receipt.setFechaSalida(LocalDateTime.now());
			receipt.setNotaSalida(request.nota().trim());
		}
		RecepcionDisco saved = receptionRepository.save(receipt);
		String nextStage = "En revisión".equals(request.estado())
				? "En revisión"
				: (receipt.getDisco().getUnidadClave() != null || receipt.getDisco().getTerminalNombre() != null
						? "Asignado" : "Disponible");
		updateLifecycle(receipt.getDisco(), nextStage, LocalDateTime.now(), request.responsable(),
				"Recepción " + request.estado() + ": " + request.nota().trim());
		recordEvent(saved, "RECEPCION_" + request.estado().toUpperCase().replace(' ', '_'), previous,
				request.estado(), request.responsable().trim(), request.nota().trim());
		return saved;
	}

	private void recordEvent(RecepcionDisco receipt, String action, String previous, String next, String user, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(receipt.getDisco().getId()));
		event.setAccion(action);
		event.setUsuario(user);
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventRepository.save(event);
		operationalFeedNotifier.publishAfterCommit();
	}

	private void requireReceiptAccess(RecepcionDisco receipt, String username, boolean globalAccess) {
		if (globalAccess) return;
		terminalAccessService.requireDiskAccess(receipt.getDisco(), username, false);
		boolean assignedTerminal = terminalAccessService.requireUserTerminals(username).stream()
				.anyMatch(terminal -> terminal.getNombre().equalsIgnoreCase(receipt.getTerminal()));
		if (!assignedTerminal) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Recepción no encontrada");
		}
	}

	private void updateLifecycle(Disco disk, String nextStage, LocalDateTime startedAt, String user, String note) {
		String previousStage = disk.getEtapaCicloVida();
		if (previousStage == null) {
			previousStage = "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())
					? "Retirado"
					: disk.getUnidadClave() != null || disk.getTerminalNombre() != null ? "Asignado" : "Disponible";
		}
		if (previousStage.equals(nextStage)) return;
		disk.setEtapaCicloVida(nextStage);
		disk.setFechaInicioEtapa(startedAt);
		diskRepository.save(disk);

		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("DISCO");
		event.setEntidadId(String.valueOf(disk.getId()));
		event.setAccion("CICLO_VIDA_ACTUALIZADO");
		event.setUsuario(user.trim());
		event.setValorAnterior(previousStage);
		event.setValorNuevo(nextStage);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventRepository.save(event);
	}
}
