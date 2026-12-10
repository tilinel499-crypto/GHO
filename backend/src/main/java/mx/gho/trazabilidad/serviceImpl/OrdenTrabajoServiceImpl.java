package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.request.OrdenTrabajoRequest;
import mx.gho.trazabilidad.dto.request.ActualizarDetalleOrdenRequest;
import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.OrdenTrabajo;
import mx.gho.trazabilidad.repository.IncidenciaRepository;
import mx.gho.trazabilidad.repository.EventoOperativoRepository;
import mx.gho.trazabilidad.repository.OrdenTrabajoRepository;
import mx.gho.trazabilidad.service.OrdenTrabajoService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

@Service
@Transactional
public class OrdenTrabajoServiceImpl implements OrdenTrabajoService {
	private static final Set<String> PRIORIDADES = Set.of("Baja", "Media", "Alta", "Critica", "Crítica");
	private static final Set<String> ESTADOS = Set.of("Pendiente", "En proceso", "Bloqueada", "Finalizada");
	private static final Set<String> RESULTADOS = Set.of("Volvió a operación", "Quedó pendiente", "Fue reemplazado");

	private final OrdenTrabajoRepository ordenRepository;
	private final EventoOperativoRepository eventoRepository;
	private final IncidenciaRepository incidenciaRepository;

	public OrdenTrabajoServiceImpl(OrdenTrabajoRepository ordenRepository, EventoOperativoRepository eventoRepository,
			IncidenciaRepository incidenciaRepository) {
		this.ordenRepository = ordenRepository;
		this.eventoRepository = eventoRepository;
		this.incidenciaRepository = incidenciaRepository;
	}

	@Override
	@Transactional(readOnly = true)
	public List<OrdenTrabajo> findAll() { return ordenRepository.findAllByOrderByVencimientoAsc(); }

	@Override
	@Transactional(readOnly = true)
	public OrdenTrabajo findById(Long id) {
		return ordenRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden no encontrada"));
	}

	@Override
	public OrdenTrabajo create(OrdenTrabajoRequest request) {
		if (!PRIORIDADES.contains(request.prioridad())) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Prioridad no válida");
		if (request.vencimiento() != null && request.vencimiento().isBefore(request.fecha())) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "El vencimiento no puede ser anterior a la fecha de creación");
		}
		if (request.incidenciaId() != null && !incidenciaRepository.existsById(request.incidenciaId())) {
			throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Incidencia relacionada no encontrada");
		}
		OrdenTrabajo order = new OrdenTrabajo();
		order.setTitulo(request.titulo().trim());
		order.setActivo(request.activo().trim());
		order.setActivoTipo(request.activoTipo() == null || request.activoTipo().isBlank() ? "ACTIVO" : request.activoTipo().trim().toUpperCase());
		order.setTerminal(request.terminal().trim());
		order.setResponsable(request.responsable().trim());
		order.setPrioridad(request.prioridad().trim());
		order.setEstado("Pendiente");
		order.setFecha(request.fecha());
		order.setVencimiento(request.vencimiento());
		order.setFechaCreacion(LocalDateTime.now());
		order.setIncidenciaId(request.incidenciaId());
		order.setActividades(trimToNull(request.actividades()));
		order.setMateriales(trimToNull(request.materiales()));
		OrdenTrabajo saved = ordenRepository.save(order);
		recordEvent(saved, "CREADA", null, "Pendiente", request.responsable(), request.titulo());
		return saved;
	}

	@Override
	public OrdenTrabajo changeStatus(Long id, String estado, String responsable, String nota, String resultado) {
		if (!ESTADOS.contains(estado)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Estado no válido");
		OrdenTrabajo order = ordenRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden no encontrada"));
		boolean closing = "Finalizada".equals(estado) && !"Finalizada".equals(order.getEstado());
		boolean reopening = "Finalizada".equals(order.getEstado()) && !"Finalizada".equals(estado);
		boolean blocking = "Bloqueada".equals(estado) && !"Bloqueada".equals(order.getEstado());
		boolean unblocking = "Bloqueada".equals(order.getEstado()) && !"Bloqueada".equals(estado);
		if (closing && (resultado == null || !RESULTADOS.contains(resultado))) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Selecciona un resultado operativo válido para cerrar la orden");
		}
		if ((closing || reopening || blocking || unblocking) && (nota == null || nota.trim().length() < 10)) {
			throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Documenta al menos 10 caracteres de resultado o motivo para cerrar, bloquear o reabrir");
		}
		String previous = order.getEstado();
		order.setEstado(estado);
		order.setResponsable(responsable.trim());
		if ("En proceso".equals(estado) && order.getFechaInicio() == null) order.setFechaInicio(LocalDateTime.now());
		if (closing) order.setFechaCierre(LocalDateTime.now());
		else if (!"Finalizada".equals(estado)) order.setFechaCierre(null);
		if (closing) order.setResultadoOperativo(resultado);
		if (reopening) order.setResultadoOperativo(null);
		OrdenTrabajo saved = ordenRepository.save(order);
		String action = reopening ? "REABIERTA" : closing ? "FINALIZADA" : blocking ? "BLOQUEADA" : unblocking ? "DESBLOQUEADA" : "ESTADO_ACTUALIZADO";
		recordEvent(saved, action, previous, closing ? estado + " · " + resultado : estado, responsable, nota);
		return saved;
	}

	@Override
	public OrdenTrabajo updateDetails(Long id, ActualizarDetalleOrdenRequest request) {
		OrdenTrabajo order = ordenRepository.findById(id)
				.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Orden no encontrada"));
		order.setActividades(trimToNull(request.actividades()));
		order.setMateriales(trimToNull(request.materiales()));
		OrdenTrabajo saved = ordenRepository.save(order);
		recordEvent(saved, "DETALLE_ACTUALIZADO", null, saved.getEstado(), request.responsable(),
				"Actividades y materiales actualizados.");
		return saved;
	}

	private String trimToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

	private void recordEvent(OrdenTrabajo order, String action, String previous, String next, String user, String note) {
		EventoOperativo event = new EventoOperativo();
		event.setEntidadTipo("ORDEN_TRABAJO");
		event.setEntidadId(String.valueOf(order.getId()));
		event.setAccion(action);
		event.setUsuario(user.trim());
		event.setValorAnterior(previous);
		event.setValorNuevo(next);
		event.setNota(note);
		event.setFecha(LocalDateTime.now());
		eventoRepository.save(event);
	}
}
