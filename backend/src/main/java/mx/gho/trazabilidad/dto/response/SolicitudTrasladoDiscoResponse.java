package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SolicitudTrasladoDisco;

import java.time.LocalDateTime;

public record SolicitudTrasladoDiscoResponse(
        Long id,
        Long discoId,
        String discoClave,
        Long terminalOrigenId,
        String terminalOrigen,
        String regionOrigen,
        Long terminalDestinoId,
        String terminalDestino,
        String regionDestino,
        Long unidadDestinoId,
        String unidadDestino,
        String dvrDestino,
        String rackDestino,
        String bahiaDestino,
        String motivo,
        String estado,
        String solicitadoPor,
        LocalDateTime fechaSolicitud,
        String revisadoPor,
        LocalDateTime fechaRevision,
        String notaRevision,
        Long movimientoId
) {
    public static SolicitudTrasladoDiscoResponse from(SolicitudTrasladoDisco request) {
        return new SolicitudTrasladoDiscoResponse(
                request.getId(),
                request.getDisco().getId(),
                request.getDisco().getClave(),
                request.getTerminalOrigen().getId(),
                request.getTerminalOrigen().getNombre(),
                request.getTerminalOrigen().getRegion() == null ? null : request.getTerminalOrigen().getRegion().getNombre(),
                request.getTerminalDestino().getId(),
                request.getTerminalDestino().getNombre(),
                request.getTerminalDestino().getRegion() == null ? null : request.getTerminalDestino().getRegion().getNombre(),
                request.getUnidadDestino() == null ? null : request.getUnidadDestino().getId(),
                request.getUnidadDestino() == null ? null : request.getUnidadDestino().getClave(),
                request.getDvrDestino(),
                request.getRackDestino(),
                request.getBahiaDestino(),
                request.getMotivo(),
                request.getEstado(),
                request.getSolicitadoPor(),
                request.getFechaSolicitud(),
                request.getRevisadoPor(),
                request.getFechaRevision(),
                request.getNotaRevision(),
                request.getMovimiento() == null ? null : request.getMovimiento().getId());
    }
}
