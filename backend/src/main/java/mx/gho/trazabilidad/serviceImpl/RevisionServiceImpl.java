package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.request.RevisionRequest;
import mx.gho.trazabilidad.dto.response.RevisionResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.PoliticaPreventiva;
import mx.gho.trazabilidad.entity.Revision;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.PoliticaPreventivaRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import mx.gho.trazabilidad.service.EvaluadorPreventivo;
import mx.gho.trazabilidad.service.IncidenciaService;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import mx.gho.trazabilidad.service.RevisionService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.HexFormat;

@Service
@Transactional
public class RevisionServiceImpl implements RevisionService {
	private final RevisionRepository revisionRepository;
	private final DiscoRepository discoRepository;
	private final EventoOperativoRepository eventoRepository;
	private final IncidenciaService incidenciaService;
	private final OrdenTrabajoService ordenTrabajoService;
	private final PoliticaPreventivaRepository politicaRepository;
	private final EvaluadorPreventivo evaluadorPreventivo;

	public RevisionServiceImpl(RevisionRepository revisionRepository, DiscoRepository discoRepository,
			EventoOperativoRepository eventoRepository, IncidenciaService incidenciaService,
			OrdenTrabajoService ordenTrabajoService, PoliticaPreventivaRepository politicaRepository,
			EvaluadorPreventivo evaluadorPreventivo) {
		this.revisionRepository = revisionRepository;
		this.discoRepository = discoRepository;
		this.eventoRepository = eventoRepository;
		this.incidenciaService = incidenciaService;
		this.ordenTrabajoService = ordenTrabajoService;
		this.politicaRepository = politicaRepository;
		this.evaluadorPreventivo = evaluadorPreventivo;
	}

	@Override
	@Transactional(readOnly = true)
	public List<RevisionResponse> findAll(Long discoId) {
		List<Revision> revisions = discoId == null
				? revisionRepository.findAll()
				: revisionRepository.findByDiscoIdOrderByFechaRevisionDesc(discoId);
		return revisions.stream().map(revision -> RevisionResponse.from(revision, null, null)).toList();
	}

	@Override
	@Transactional(readOnly = true)
	public RevisionResponse findById(Long id) {
		Revision revision = revisionRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Revisión no encontrada"));
		return RevisionResponse.from(revision, null, null);
	}

	@Override
	public RevisionResponse create(RevisionRequest request, String usuarioAutenticado) {
		if (!request.proximaRevision().isAfter(request.fecha())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La próxima revisión debe ser posterior a la fecha de captura");
		}
		if ("Con hallazgos".equals(request.resultado()) && (request.observaciones() == null || request.observaciones().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Describe los hallazgos antes de generar el seguimiento");
		}

		String responsable = usuarioAutenticado == null ? "" : usuarioAutenticado.trim();
		if (responsable.isBlank()) {
			throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "No se pudo identificar al técnico autenticado");
		}
		if (responsable.length() > 100) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El identificador del técnico excede 100 caracteres");
		}

		String solicitudHash = submissionHash(request, responsable);
		Revision existing = revisionRepository.findBySolicitudId(request.solicitudId()).orElse(null);
		if (existing != null) {
			return existingRequest(existing, solicitudHash);
		}

		Disco disk = discoRepository.findByIdAndEliminadoFalseForUpdate(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		existing = revisionRepository.findBySolicitudId(request.solicitudId()).orElse(null);
		if (existing != null) {
			return existingRequest(existing, solicitudHash);
		}
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede revisar un disco retirado o inactivo");
		}

		String before = measurementSnapshot(disk.getTemperaturaC(), disk.getSectoresDanados(), disk.getHorasUso(), disk.getEstadoSmart());
		var measurements = request.mediciones();
		if (isSmartWarning(measurements.smart())
				&& (!"Con hallazgos".equals(request.resultado())
						|| request.observaciones() == null || request.observaciones().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
					"SMART requiere clasificar la revisión con hallazgos y justificarlo en las observaciones");
		}
		String after = measurementSnapshot(measurements.temperaturaC(), measurements.sectoresDanados(), measurements.horasUso(), measurements.smart());
		int periodDays = Math.toIntExact(ChronoUnit.DAYS.between(request.fecha(), request.proximaRevision()));
		List<String> alerts = evaluadorPreventivo.evaluar(
				new EvaluadorPreventivo.LecturaDisco(measurements.temperaturaC(), measurements.sectoresDanados(),
						measurements.horasUso(), isSmartCritical(measurements.smart())),
				activeThresholds());

		Revision revision = new Revision();
		revision.setDisco(disk);
		revision.setFechaRevision(request.fecha());
		revision.setResponsable(responsable);
		revision.setResultado(request.resultado());
		revision.setObservaciones(request.observaciones() == null ? "" : request.observaciones().trim());
		revision.setPeriodoDias(periodDays);
		revision.setEstadoAnterior(before);
		revision.setEstadoNuevo(after);
		revision.setFechaCreacion(LocalDateTime.now());
		revision.setSolicitudId(request.solicitudId());
		revision.setSolicitudHash(solicitudHash);
		revision.setTerminalCaptura(blankToNull(disk.getTerminalNombre()));
		revision = revisionRepository.saveAndFlush(revision);

		disk.setTemperaturaC(measurements.temperaturaC());
		disk.setSectoresDanados(measurements.sectoresDanados());
		disk.setHorasUso(measurements.horasUso());
		disk.setEstadoSmart(measurements.smart());
		disk.setFechaUltimaRevision(request.fecha());
		disk.setFechaProximaRevision(request.proximaRevision());
		disk.setResponsableRevision(responsable);
		disk.setResultadoRevision(request.observaciones() == null ? request.resultado() : request.observaciones().trim());
		discoRepository.save(disk);

		Long incidentId = null;
		Long orderId = null;
		if ("Con hallazgos".equals(request.resultado())) {
			String priority = isCritical(alerts) ? "Critica" : "Alta";
			var incident = incidenciaService.createFromReview(new IncidenciaRequest(disk.getId(), null, null,
					"Hallazgo de revisión", request.observaciones().trim(), priority, responsable,
					request.fecha(), null, List.of()));
			incidentId = incident.getId();

			var order = ordenTrabajoService.create(new OrdenTrabajoRequest(
					"Atender hallazgo de revisión · " + disk.getClave(), disk.getClave(), "DISCO",
					blankToDefault(disk.getTerminalNombre(), "Terminal sin registrar"), responsable,
					priority, request.fecha(), null, incidentId,
					"Evaluar y atender el hallazgo de la revisión.", null));
			orderId = order.getId();
		}

		revision.setIncidenciaId(incidentId);
		revision.setOrdenTrabajoId(orderId);
		revisionRepository.save(revision);
		recordEvent(revision, before, after, incidentId, orderId);
		return RevisionResponse.from(revision, incidentId, orderId);
	}

	private RevisionResponse existingRequest(Revision existing, String solicitudHash) {
		if (!solicitudHash.equals(existing.getSolicitudHash())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"El identificador de solicitud ya fue usado con datos distintos");
		}
		return RevisionResponse.from(existing, existing.getIncidenciaId(), existing.getOrdenTrabajoId());
	}

	private EvaluadorPreventivo.Umbrales activeThresholds() {
		PoliticaPreventiva policy = politicaRepository.findById(PoliticaPreventiva.SINGLETON_ID).orElse(null);
		if (policy == null || !policy.isActivo()) {
			return null;
		}
		if (policy.getTemperaturaMaximaC() == null || policy.getSectoresDanadosDesde() == null
				|| policy.getHorasUsoDesde() == null) {
			throw new ResponseStatusException(HttpStatus.CONFLICT,
					"La política preventiva activa no tiene todos sus umbrales configurados");
		}
		return new EvaluadorPreventivo.Umbrales(policy.getTemperaturaMaximaC(),
				policy.getSectoresDanadosDesde(), policy.getHorasUsoDesde());
	}

	private String submissionHash(RevisionRequest request, String responsable) {
		try {
			MessageDigest digest = MessageDigest.getInstance("SHA-256");
			List<String> values = List.of(
					request.discoId().toString(),
					request.fecha().toString(),
					request.proximaRevision().toString(),
					responsable,
					request.resultado(),
					request.observaciones() == null ? "" : request.observaciones().trim(),
					request.mediciones().temperaturaC().toString(),
					request.mediciones().sectoresDanados().toString(),
					request.mediciones().horasUso().toString(),
					request.mediciones().smart());
			for (String value : values) {
				byte[] bytes = value.getBytes(StandardCharsets.UTF_8);
				digest.update(ByteBuffer.allocate(Integer.BYTES).putInt(bytes.length).array());
				digest.update(bytes);
			}
			return HexFormat.of().formatHex(digest.digest());
		} catch (NoSuchAlgorithmException exception) {
			throw new IllegalStateException("No se pudo preparar la huella de idempotencia", exception);
		}
	}

	private String measurementSnapshot(Integer temperature, Integer sectors, Long hours, String smart) {
		return "Temp=" + temperature + "; sectores=" + sectors + "; horas=" + hours + "; SMART=" + smart;
	}

	private boolean isCritical(List<String> alerts) {
		return alerts.contains("SMART critico") || alerts.contains("Sectores dañados")
				|| alerts.contains("Temperatura elevada") || alerts.contains("Horas de uso excedidas");
	}

	private boolean isSmartWarning(String smart) {
		return "Advertencia".equalsIgnoreCase(smart) || isSmartCritical(smart);
	}

	private boolean isSmartCritical(String smart) {
		return "Critico".equalsIgnoreCase(smart) || "Crítico".equalsIgnoreCase(smart);
	}

	private String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private String blankToDefault(String value, String fallback) {
		return value == null || value.isBlank() ? fallback : value.trim();
	}

	private void recordEvent(Revision revision, String before, String after, Long incidentId, Long orderId) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("REVISION");
		event.setEntidadId(String.valueOf(revision.getId()));
		event.setAccion("REGISTRADA");
		event.setUsuario(revision.getResponsable());
		event.setValorAnterior(before);
		event.setValorNuevo(after);
		event.setNota("Disco " + revision.getDisco().getClave() + " · " + revision.getResultado()
				+ " · Terminal " + blankToDefault(revision.getTerminalCaptura(), "sin registrar")
				+ (incidentId == null ? "" : " · Incidencia " + incidentId)
				+ (orderId == null ? "" : " · Orden " + orderId));
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
