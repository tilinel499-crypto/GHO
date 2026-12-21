package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SolicitudTerminal;

import java.time.LocalDateTime;

public record SolicitudTerminalResponse(
        Long id,
        String solicitante,
        String nombreTerminal,
        String codigoTerminal,
        String ubicacion,
        String estado,
        String logoUrl,
        LocalDateTime fechaSolicitud,
        Long terminalAprobadaId,
        String revisadaPor,
        LocalDateTime fechaRevision,
        String motivoRevision
) {
    public static SolicitudTerminalResponse from(SolicitudTerminal request) {
        return new SolicitudTerminalResponse(
                request.getId(),
                request.getSolicitante().getNombre(),
                request.getNombreTerminal(),
                request.getCodigoTerminal(),
                request.getUbicacion(),
                request.getEstado(),
                request.getLogoPath() == null ? null : "/api/terminales/solicitudes/" + request.getId() + "/logo",
                request.getFechaSolicitud(),
                request.getTerminalAprobada() == null ? null : request.getTerminalAprobada().getId(),
                request.getRevisadaPor(),
                request.getFechaRevision(),
                request.getMotivoRevision()
        );
    }
}
