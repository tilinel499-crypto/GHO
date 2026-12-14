package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.MovimientoActivo;

import java.time.LocalDate;

public record MovimientoActivoResponse(
	Long id,
	Long discoId,
	String discoClave,
	Long unidadId,
	String unidadClave,
	String tipo,
	String antes,
	String despues,
	String responsable,
	String motivo,
	LocalDate fecha
) {
	public static MovimientoActivoResponse from(MovimientoActivo movement) {
		return new MovimientoActivoResponse(movement.getId(), movement.getDisco().getId(), movement.getDisco().getClave(),
				movement.getUnidad() == null ? null : movement.getUnidad().getId(),
				movement.getUnidad() == null ? null : movement.getUnidad().getClave(),
				movement.getTipo(), movement.getAntes(), movement.getDespues(), movement.getResponsable(), movement.getMotivo(), movement.getFecha());
	}
}
