package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.request.ActualizarAnalisisIncidenciaRequest;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.service.IncidenciaService;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.Set;

@Service
@Transactional
public class IncidenciaServiceImpl implements IncidenciaService {

	private static final Set<String> PRIORIDADES = Set.of("Baja", "Media", "Alta", "Critica", "Crítica");
	private static final Set<String> ESTADOS = Set.of("Abierto", "En proceso", "Solucionado");
	private static final Set<String> ESTADOS_CAUSA = Set.of("NO_EVALUADA", "SUGERIDA", "CONFIRMADA");

	private final IncidenciaRepository incidenciaRepository;
	private final DiscoRepository discoRepository;
	private final EventoOperativoRepository eventoRepository;
	private final OrdenTrabajoService ordenTrabajoService;
	private final OperationalFeedNotifier operationalFeedNotifier;

	public IncidenciaServiceImpl(IncidenciaRepository incidenciaRepository, DiscoRepository discoRepository,
			EventoOperativoRepository eventoRepository, OrdenTrabajoService ordenTrabajoService,
			OperationalFeedNotifier operationalFeedNotifier) {
		this.incidenciaRepository = incidenciaRepository;
		this.discoRepository = discoRepository;
		this.eventoRepository = eventoRepository;
		this.ordenTrabajoService = ordenTrabajoService;
		this.operationalFeedNotifier = operationalFeedNotifier;
	}

	@Override
	@Transactional(readOnly = true)
	public List<Incidencia> findAll() {
		return incidenciaRepository.findAllByOrderByFechaCreacionDesc();
	}

	@Override
	@Transactional(readOnly = true)
	public Incidencia findById(Long id) {
		return incidenciaRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia no encontrada"));
	}

	@Override
	public Incidencia create(IncidenciaRequest request) {
		return create(request, true);
	}

	@Override
	public Incidencia createFromReview(IncidenciaRequest request) {
		return create(request, false);
	}

	private Incidencia create(IncidenciaRequest request, boolean createCriticalOrder) {
		if ((request.discoId() == null) == (request.activoTipo() == null || request.activoTipo().isBlank() || request.activoId() == null || request.activoId().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Indica discoId o el par activoTipo/activoId");
		}
		if (!PRIORIDADES.contains(request.prioridad())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad no válida");
		}

		Incidencia incidencia = new Incidencia();
		if (request.discoId() != null) {
			Disco disco = discoRepository.findById(request.discoId()).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
			incidencia.setDisco(disco);
			incidencia.setActivoTipo("DISCO");
			incidencia.setActivoId(String.valueOf(disco.getId()));
		} else {
			incidencia.setActivoTipo(request.activoTipo().trim().toUpperCase());
			incidencia.setActivoId(request.activoId().trim());
		}
		incidencia.setTipo(request.tipo().trim());
		incidencia.setDescripcion(request.descripcion().trim());
		incidencia.setSeveridad(request.prioridad().trim());
		incidencia.setEstado("Abierto");
		incidencia.setResponsable(request.responsable().trim());
		incidencia.setFechaReporte(request.fechaReporte() == null ? LocalDate.now() : request.fechaReporte());
		incidencia.setSlaHoras(request.slaHoras());
		incidencia.setFechaCreacion(LocalDateTime.now());
		Incidencia saved = incidenciaRepository.save(incidencia);
		recordEvent(saved, "CREADA", null, "Abierto", request.responsable(), request.descripcion());
		if (createCriticalOrder && isCritical(saved.getSeveridad())) {
			ordenTrabajoService.createForCriticalIncident(saved);
		}
		return saved;
	}

	@Override
	public Incidencia updateAnalysis(Long id, ActualizarAnalisisIncidenciaRequest request, String responsable) {
		if (!ESTADOS_CAUSA.contains(request.estadoCausa())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado de causa no válido");
		}
		String causa = normalize(request.causaAnalisis());
		if (!"NO_EVALUADA".equals(request.estadoCausa()) && (causa == null || causa.isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Describe la causa para marcarla como sugerida o confirmada");
		}
		if ("NO_EVALUADA".equals(request.estadoCausa()) && causa != null && !causa.isBlank()) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Una causa descrita debe marcarse como sugerida o confirmada");
		}

		Incidencia incidencia = incidenciaRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia no encontrada"));
		String previous = formatAnalysis(incidencia.getEstadoCausa(), incidencia.getSintomaObservado(),
				incidencia.getCausaAnalisis(), incidencia.getAccionCorrectiva());
		String next = formatAnalysis(request.estadoCausa(), request.sintomaObservado(), causa, request.accionCorrectiva());
		incidencia.setSintomaObservado(normalize(request.sintomaObservado()));
		incidencia.setCausaAnalisis(causa);
		incidencia.setEstadoCausa(request.estadoCausa());
		incidencia.setAccionCorrectiva(normalize(request.accionCorrectiva()));
		Incidencia saved = incidenciaRepository.save(incidencia);
		recordEvent(saved, "ANALISIS_CAUSA_ACTUALIZADO", previous, next, responsable,
				"Síntoma, valoración de causa y acción correctiva actualizados por el usuario.");
		return saved;
	}

	@Override
	public Incidencia updateSla(Long id, Integer slaHoras, String responsable) {
		Incidencia incidencia = incidenciaRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia no encontrada"));
		String previous = incidencia.getSlaHoras() == null ? null : incidencia.getSlaHoras() + " horas";
		incidencia.setSlaHoras(slaHoras);
		Incidencia saved = incidenciaRepository.save(incidencia);
		String next = slaHoras == null ? null : slaHoras + " horas";
		recordEvent(saved, "SLA_ACTUALIZADO", previous, next, responsable,
				slaHoras == null ? "Objetivo SLA eliminado." : "Objetivo SLA configurado; no implica una política global.");
		return saved;
	}

	@Override
	public Incidencia changeStatus(Long id, String estado, String responsable, String nota) {
		if (!ESTADOS.contains(estado)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado no válido");
		Incidencia incidencia = incidenciaRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia no encontrada"));
		boolean closing = "Solucionado".equals(estado) && !"Solucionado".equals(incidencia.getEstado());
		boolean reopening = "Solucionado".equals(incidencia.getEstado()) && !"Solucionado".equals(estado);
		if ((closing || reopening) && (nota == null || nota.trim().length() < 10)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Documenta al menos 10 caracteres de resultado o motivo para cerrar/reabrir");
		}
		String previous = incidencia.getEstado();
		LocalDateTime now = LocalDateTime.now();
		incidencia.setEstado(estado);
		if (("En proceso".equals(estado) || "Solucionado".equals(estado))
				&& incidencia.getFechaPrimeraRespuesta() == null) {
			incidencia.setFechaPrimeraRespuesta(now);
		}
		incidencia.setResponsable(responsable.trim());
		incidencia.setFechaCierre("Solucionado".equals(estado) ? now : null);
		Incidencia saved = incidenciaRepository.save(incidencia);
		recordEvent(saved, reopening ? "REABIERTA" : closing ? "RESUELTA" : "ESTADO_ACTUALIZADO", previous, estado, responsable, nota);
		return saved;
	}

	private void recordEvent(Incidencia incidencia, String action, String previous, String next, String user, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("INCIDENCIA");
		event.setEntidadId(String.valueOf(incidencia.getId()));
		event.setAccion(action);
		event.setUsuario(user.trim());
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
		operationalFeedNotifier.publishAfterCommit();
	}

	private String normalize(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private boolean isCritical(String priority) {
		return priority != null && "critica".equals(Normalizer.normalize(priority,
				Normalizer.Form.NFD).replaceAll("\\p{M}", "").trim().toLowerCase(Locale.ROOT));
	}

	private String formatAnalysis(String status, String symptom, String cause, String action) {
		return "Estado: " + status + "; síntoma: " + auditValue(symptom)
				+ "; causa: " + auditValue(cause) + "; acción: " + auditValue(action);
	}

	private String auditValue(String value) {
		if (value == null || value.isBlank()) return "—";
		String normalized = value.trim();
		return normalized.length() > 100 ? normalized.substring(0, 100) + "…" : normalized;
	}

}
