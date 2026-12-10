package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SolicitudReemplazo;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record SolicitudReemplazoResponse(
		Long id,
		Long discoRetiradoId,
		String discoRetiradoClave,
		Long discoNuevoId,
		String discoNuevoClave,
		String etapa,
		String causa,
		String responsable,
		LocalDateTime fechaSolicitud,
		LocalDateTime fechaActualizacion,
		LocalDateTime fechaCierre,
		BigDecimal costoEstimado,
		BigDecimal costoReal
) {
	public static SolicitudReemplazoResponse from(SolicitudReemplazo request) {
		return new SolicitudReemplazoResponse(
				request.getId(),
				request.getDiscoRetirado().getId(),
				request.getDiscoRetirado().getClave(),
				request.getDiscoNuevo() == null ? null : request.getDiscoNuevo().getId(),
				request.getDiscoNuevo() == null ? null : request.getDiscoNuevo().getClave(),
				request.getEtapa(),
				request.getCausa(),
				request.getResponsable(),
				request.getFechaSolicitud(),
				request.getFechaActualizacion(),
				request.getFechaCierre(),
				request.getCostoEstimado(),
				request.getCostoReal());
	}
}
