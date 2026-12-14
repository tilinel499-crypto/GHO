package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EntregaTurnoPendiente;

import java.time.LocalDate;

public record PendienteEntregaTurnoResponse(
        String tipo,
        String folio,
        String titulo,
        LocalDate fechaObjetivo
) {
    public static PendienteEntregaTurnoResponse from(EntregaTurnoPendiente pendiente) {
        return new PendienteEntregaTurnoResponse(pendiente.getTipo(), pendiente.getFolio(),
                pendiente.getTitulo(), pendiente.getFechaObjetivo());
    }
}
