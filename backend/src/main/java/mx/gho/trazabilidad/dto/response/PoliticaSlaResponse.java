package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.PoliticaSla;

import java.time.LocalDateTime;

public record PoliticaSlaResponse(
        String prioridad,
        Integer respuestaMinutos,
        Integer resolucionMinutos,
        boolean activo,
        LocalDateTime fechaActivacion,
        String actualizadoPor,
        LocalDateTime fechaActualizacion
) {
    public static PoliticaSlaResponse from(PoliticaSla policy) {
        return new PoliticaSlaResponse(policy.getPrioridad(), policy.getRespuestaMinutos(),
                policy.getResolucionMinutos(), policy.isActivo(), policy.getFechaActivacion(),
                policy.getActualizadoPor(), policy.getFechaActualizacion());
    }
}
