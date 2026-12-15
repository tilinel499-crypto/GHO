package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SolicitudCorreccionOperacion;

import java.time.LocalDateTime;

public record SolicitudCorreccionOperacionResponse(
        Long id,
        Long operacionId,
        String unidadClave,
        String discoBajaClave,
        String discoSubeClave,
        String motivo,
        String correccionPropuesta,
        String estado,
        String solicitante,
        String aprobador,
        String notaDecision,
        LocalDateTime fechaCreacion,
        LocalDateTime fechaDecision
) {
    public static SolicitudCorreccionOperacionResponse from(SolicitudCorreccionOperacion request) {
        var operation = request.getOperacion();
        return new SolicitudCorreccionOperacionResponse(
                request.getId(),
                operation.getId(),
                operation.getUnidad().getClave(),
                operation.getDiscoBaja().getClave(),
                operation.getDiscoSube().getClave(),
                request.getMotivo(),
                request.getCorreccionPropuesta(),
                request.getEstado(),
                request.getSolicitante(),
                request.getAprobador(),
                request.getNotaDecision(),
                request.getFechaCreacion(),
                request.getFechaDecision());
    }
}
