package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EntregaTurno;

import java.time.LocalDateTime;
import java.util.List;

public record EntregaTurnoResponse(
        Long id,
        String terminal,
        String nota,
        String creadoPor,
        LocalDateTime fechaCreacion,
        String estado,
        String recibidoPor,
        LocalDateTime fechaRecepcion,
        List<PendienteEntregaTurnoResponse> pendientes
) {
    public static EntregaTurnoResponse from(EntregaTurno entrega) {
        return new EntregaTurnoResponse(entrega.getId(), entrega.getTerminal(), entrega.getNota(),
                entrega.getCreadoPor(), entrega.getFechaCreacion(), entrega.getEstado(),
                entrega.getRecibidoPor(), entrega.getFechaRecepcion(),
                entrega.getPendientes().stream().map(PendienteEntregaTurnoResponse::from).toList());
    }
}
