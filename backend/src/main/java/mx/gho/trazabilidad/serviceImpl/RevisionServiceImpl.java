package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.IncidenciaRequest;
import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.request.RevisionRequest;
import mx.gho.trazabilidad.dto.response.RevisionResponse;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Revision;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.RevisionRepository;
import mx.gho.trazabilidad.service.IncidenciaService;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import mx.gho.trazabilidad.service.RevisionService;
import mx.gho.trazabilidad.service.RevisionService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Service
@Transactional
public class RevisionServiceImpl implements RevisionService {
	private final RevisionRepository revisionRepository;
	private final DiscoRepository discoRepository;
	private final EventoOperativoRepository eventoRepository;
	private final IncidenciaService incidenciaService;
	private final OrdenTrabajoService ordenTrabajoService;

	public RevisionServiceImpl(RevisionRepository revisionRepository, DiscoRepository discoRepository,
			EventoOperativoRepository eventoRepository, IncidenciaService incidenciaService,
			OrdenTrabajoService ordenTrabajoService) {
		this.revisionRepository = revisionRepository;
		this.discoRepository = discoRepository;
		this.eventoRepository = eventoRepository;
		this.incidenciaService = incidenciaService;
		this.ordenTrabajoService = ordenTrabajoService;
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
	public RevisionResponse create(RevisionRequest request) {
		if (!request.proximaRevision().isAfter(request.fecha())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "La próxima revisión debe ser posterior a la fecha de captura");
		}
		if ("Con hallazgos".equals(request.resultado()) && (request.observaciones() == null || request.observaciones().isBlank())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Describe los hallazgos antes de generar el seguimiento");
		}

		Disco disk = discoRepository.findById(request.discoId())
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Disco no encontrado"));
		if (!disk.isActivo() || "Retirado".equalsIgnoreCase(disk.getEstado()) || "Destruido".equalsIgnoreCase(disk.getEstado())) {
			throw new ResponseStatusException(HttpStatus.CONFLICT, "No se puede revisar un disco retirado o inactivo");
		}

		String before = measurementSnapshot(disk.getTemperaturaC(), disk.getSectoresDanados(), disk.getHorasUso(), disk.getEstadoSmart());
		var measurements = request.mediciones();
		String after = measurementSnapshot(measurements.temperaturaC(), measurements.sectoresDanados(), measurements.horasUso(), measurements.smart());
		int periodDays = Math.toIntExact(ChronoUnit.DAYS.between(request.fecha(), request.proximaRevision()));

		Revision revision = new Revision();
		revision.setDisco(disk);
		revision.setFechaRevision(request.fecha());
		revision.setResponsable(request.responsable().trim());
		revision.setResultado(request.resultado());
		revision.setObservaciones(request.observaciones() == null ? "" : request.observaciones().trim());
		revision.setPeriodoDias(periodDays);
		revision.setEstadoAnterior(before);
		revision.setEstadoNuevo(after);
		revision.setFechaCreacion(LocalDateTime.now());
		revision = revisionRepository.saveAndFlush(revision);

		disk.setTemperaturaC(measurements.temperaturaC());
		disk.setSectoresDanados(measurements.sectoresDanados());
		disk.setHorasUso(measurements.horasUso());
		disk.setEstadoSmart(measurements.smart());
		disk.setFechaUltimaRevision(request.fecha());
		disk.setFechaProximaRevision(request.proximaRevision());
		disk.setResponsableRevision(request.responsable().trim());
		disk.setResultadoRevision(request.observaciones() == null ? request.resultado() : request.observaciones().trim());
		discoRepository.save(disk);

		Long incidentId = null;
		Long orderId = null;
		if ("Con hallazgos".equals(request.resultado())) {
			String priority = isCritical(measurements.smart(), measurements.sectoresDanados(), measurements.temperaturaC()) ? "Critica" : "Alta";
			var incident = incidenciaService.create(new IncidenciaRequest(disk.getId(), null, null,
					"Hallazgo de revisión", request.observaciones().trim(), priority, request.responsable().trim(),
					request.fecha(), null, List.of()));
			incidentId = incident.getId();

			var order = ordenTrabajoService.create(new OrdenTrabajoRequest(
					"Atender hallazgo de revisión · " + disk.getClave(), disk.getClave(), "DISCO",
					blankToDefault(disk.getTerminalNombre(), "Terminal sin registrar"), request.responsable().trim(),
					priority, request.fecha(), null, incidentId,
					"Evaluar y atender el hallazgo de la revisión.", null));
			orderId = order.getId();
		}

		recordEvent(revision, before, after, incidentId, orderId);
		return RevisionResponse.from(revision, incidentId, orderId);
	}

	private String measurementSnapshot(Integer temperature, Integer sectors, Long hours, String smart) {
		return "Temp=" + temperature + "; sectores=" + sectors + "; horas=" + hours + "; SMART=" + smart;
	}

	private boolean isCritical(String smart, Integer sectors, Integer temperature) {
		return "Critico".equalsIgnoreCase(smart) || "Crítico".equalsIgnoreCase(smart) || sectors >= 10 || temperature >= 50;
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
				+ (incidentId == null ? "" : " · Incidencia " + incidentId)
				+ (orderId == null ? "" : " · Orden " + orderId));
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
