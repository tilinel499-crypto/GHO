package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.OrdenTrabajo;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record OrdenTrabajoResponse(
		Long id,
		String titulo,
		String activo,
		String activoTipo,
		String terminal,
		String responsable,
		String prioridad,
		String estado,
		LocalDate fecha,
		LocalDate vencimiento,
		LocalDateTime fechaInicio,
		LocalDateTime fechaCierre,
		Long incidenciaId,
		String actividades,
		String materiales,
		String resultadoOperativo,
		List<IncidenciaResponse.SeguimientoResponse> historial
) {
	public static OrdenTrabajoResponse from(OrdenTrabajo orden, List<EventoOperativo> eventos) {
		List<IncidenciaResponse.SeguimientoResponse> history = eventos.stream()
				.map(event -> new IncidenciaResponse.SeguimientoResponse(event.getId(), event.getAccion(), event.getUsuario(), event.getValorAnterior(), event.getValorNuevo(), event.getNota(), event.getFecha()))
				.toList();
		return new OrdenTrabajoResponse(orden.getId(), orden.getTitulo(), orden.getActivo(), orden.getActivoTipo(), orden.getTerminal(), orden.getResponsable(), orden.getPrioridad(), orden.getEstado(), orden.getFecha(), orden.getVencimiento(), orden.getFechaInicio(), orden.getFechaCierre(), orden.getIncidenciaId(), orden.getActividades(), orden.getMateriales(), orden.getResultadoOperativo(), history);
	}
}
