package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.IntervencionTecnica;

import java.time.LocalDateTime;

public record IntervencionTecnicaResponse(
        Long id,
        Long unidadId,
        String unidadClave,
        Long terminalId,
        String terminalNombre,
        Long bandejaId,
        String bandejaCodigo,
        Long discoRetiradoId,
        String discoRetiradoClave,
        Long discoInstaladoId,
        String discoInstaladoClave,
        String tecnico,
        String actividad,
        String motivo,
        String observaciones,
        String resultado,
        String estado,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        LocalDateTime fechaSincronizacion,
        String claveSincronizacion
) {
    public static IntervencionTecnicaResponse from(IntervencionTecnica item) {
        return new IntervencionTecnicaResponse(
                item.getId(),
                item.getUnidad().getId(),
                item.getUnidad().getClave(),
                item.getUnidad().getTerminal() == null ? null : item.getUnidad().getTerminal().getId(),
                item.getUnidad().getTerminal() == null ? null : item.getUnidad().getTerminal().getNombre(),
                item.getBandeja() == null ? null : item.getBandeja().getId(),
                item.getBandeja() == null ? null : item.getBandeja().getCodigoQr(),
                item.getDiscoRetirado() == null ? null : item.getDiscoRetirado().getId(),
                item.getDiscoRetirado() == null ? null : item.getDiscoRetirado().getClave(),
                item.getDiscoInstalado() == null ? null : item.getDiscoInstalado().getId(),
                item.getDiscoInstalado() == null ? null : item.getDiscoInstalado().getClave(),
                item.getTecnico(),
                item.getActividad(),
                item.getMotivo(),
                item.getObservaciones(),
                item.getResultado(),
                item.getEstado(),
                item.getFechaInicio(),
                item.getFechaFin(),
                item.getFechaSincronizacion(),
                item.getClaveSincronizacion()
        );
    }
}
