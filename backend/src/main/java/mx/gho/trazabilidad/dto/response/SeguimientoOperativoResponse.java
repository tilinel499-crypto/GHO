package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.SeguimientoOperativo;

import java.time.LocalDateTime;

public record SeguimientoOperativoResponse(
        Long id,
        String tipoObjetivo,
        String idObjetivo,
        String terminal,
        String categoria,
        String prioridad,
        String estado,
        String responsable,
        String creadoPor,
        String actualizadoPor,
        LocalDateTime fechaCreacion,
        LocalDateTime actualizadoEn
) {
    public static SeguimientoOperativoResponse from(SeguimientoOperativo followup) {
        return new SeguimientoOperativoResponse(
                followup.getId(),
                followup.getTipoObjetivo(),
                followup.getIdObjetivo(),
                followup.getTerminal(),
                followup.getCategoria(),
                followup.getPrioridad(),
                followup.getEstado(),
                followup.getResponsable(),
                followup.getCreadoPor(),
                followup.getActualizadoPor(),
                followup.getFechaCreacion(),
                followup.getActualizadoEn());
    }
}
