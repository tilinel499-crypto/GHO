package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EscalamientoSla;

import java.time.LocalDateTime;

public record EscalamientoSlaResponse(
        Long id,
        String entidadTipo,
        String entidadId,
        String fase,
        String prioridad,
        LocalDateTime fechaObjetivo,
        LocalDateTime fechaEscalamiento,
        String responsable,
        String terminal,
        String detalle
) {
    public static EscalamientoSlaResponse from(EscalamientoSla escalation) {
        return new EscalamientoSlaResponse(escalation.getId(), escalation.getEntidadTipo(),
                escalation.getEntidadId(), escalation.getFase(), escalation.getPrioridad(),
                escalation.getFechaObjetivo(), escalation.getFechaEscalamiento(),
                escalation.getResponsable(), escalation.getTerminal(), escalation.getDetalle());
    }
}
