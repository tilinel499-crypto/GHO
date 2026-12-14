package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EventoOperativo;
import mx.gho.trazabilidad.entity.Incidencia;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record IncidenciaResponse(
		Long id,
		Long discoId,
		String activoTipo,
		String activoId,
		String tipo,
		String descripcion,
		String prioridad,
		String estado,
		String responsable,
		LocalDate fechaReporte,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaPrimeraRespuesta,
		Integer slaHoras,
		LocalDateTime fechaCierre,
		String sintomaObservado,
		String causaAnalisis,
		String estadoCausa,
		String accionCorrectiva,
		List<String> evidencias,
		List<SeguimientoResponse> historial
) {
	public static IncidenciaResponse from(Incidencia incidencia, List<String> evidencias, List<EventoOperativo> eventos) {
		Long diskId = incidencia.getDisco() == null ? null : incidencia.getDisco().getId();
		return new IncidenciaResponse(incidencia.getId(), diskId,
				incidencia.getActivoTipo() != null ? incidencia.getActivoTipo() : (diskId == null ? null : "DISCO"),
				incidencia.getActivoId() != null ? incidencia.getActivoId() : (diskId == null ? null : String.valueOf(diskId)),
				incidencia.getTipo(), incidencia.getDescripcion(), incidencia.getSeveridad(), incidencia.getEstado(),
				incidencia.getResponsable(), incidencia.getFechaReporte(), incidencia.getFechaCreacion(),
				incidencia.getFechaPrimeraRespuesta(), incidencia.getSlaHoras(), incidencia.getFechaCierre(),
				incidencia.getSintomaObservado(), incidencia.getCausaAnalisis(), incidencia.getEstadoCausa(),
				incidencia.getAccionCorrectiva(), evidencias, eventos.stream().map(SeguimientoResponse::from).toList());
	}

	public record SeguimientoResponse(Long id, String accion, String usuario, String antes, String despues, String nota, LocalDateTime fecha) {
		static SeguimientoResponse from(EventoOperativo evento) {
			return new SeguimientoResponse(evento.getId(), evento.getAccion(), evento.getUsuario(), evento.getValorAnterior(), evento.getValorNuevo(), evento.getNota(), evento.getFecha());
		}
	}
}
