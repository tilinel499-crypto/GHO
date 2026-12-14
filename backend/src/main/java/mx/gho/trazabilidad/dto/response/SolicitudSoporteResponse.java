package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SolicitudSoporte;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record SolicitudSoporteResponse(
		Long id,
		String folio,
		String tipo,
		String titulo,
		String descripcion,
		String prioridad,
		String estado,
		String solicitante,
		Long discoId,
		String discoClave,
		String terminal,
		String aprobador,
		String responsable,
		String notaDecision,
		Long ordenTrabajoId,
		LocalDate fechaVencimiento,
		LocalDateTime fechaDecision,
		LocalDateTime fechaCreacion,
		LocalDateTime fechaActualizacion
) {
	public static SolicitudSoporteResponse from(SolicitudSoporte request) {
		var disk = request.getDisco();
		return new SolicitudSoporteResponse(
				request.getId(),
				"GH-SOL-" + String.format("%06d", request.getId()),
				request.getTipo(),
				request.getTitulo(),
				request.getDescripcion(),
				request.getPrioridad(),
				request.getEstado(),
				request.getSolicitante(),
				disk == null ? null : disk.getId(),
				disk == null ? null : disk.getClave(),
				disk == null ? null : disk.getTerminalNombre(),
				request.getAprobador(),
				request.getResponsable(),
				request.getNotaDecision(),
				request.getOrdenTrabajoId(),
				request.getFechaVencimiento(),
				request.getFechaDecision(),
				request.getFechaCreacion(),
				request.getFechaActualizacion());
	}
}
