package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Revision;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record RevisionResponse(
	Long id,
	Long discoId,
	String discoClave,
	LocalDate fecha,
	LocalDate proximaRevision,
	String responsable,
	String resultado,
	String observaciones,
	Integer periodoDias,
	String medicionesAntes,
	String medicionesDespues,
	Long incidenciaId,
	Long ordenTrabajoId,
	String terminalCaptura,
	LocalDateTime fechaRegistro
) {
	public static RevisionResponse from(Revision revision, Long incidenciaId, Long ordenTrabajoId) {
		return new RevisionResponse(revision.getId(), revision.getDisco().getId(), revision.getDisco().getClave(),
				revision.getFechaRevision(), revision.getDisco().getFechaProximaRevision(), revision.getResponsable(),
				revision.getResultado(), revision.getObservaciones(), revision.getPeriodoDias(), revision.getEstadoAnterior(),
				revision.getEstadoNuevo(), incidenciaId == null ? revision.getIncidenciaId() : incidenciaId,
				ordenTrabajoId == null ? revision.getOrdenTrabajoId() : ordenTrabajoId,
				revision.getTerminalCaptura(), revision.getFechaCreacion());
	}
}
