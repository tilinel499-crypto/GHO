package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.MovimientoRefaccion;

import java.time.LocalDateTime;

public record MovimientoRefaccionResponse(
        Long id,
        String tipo,
        int cantidad,
        int stockAntes,
        int stockDespues,
        int disponibleAntes,
        int disponibleDespues,
        Long ordenTrabajoId,
        String motivo,
        String responsable,
        LocalDateTime fecha
) {
    public static MovimientoRefaccionResponse from(MovimientoRefaccion movement) {
        return new MovimientoRefaccionResponse(movement.getId(), movement.getTipo(), movement.getCantidad(),
                movement.getStockAntes(), movement.getStockDespues(), movement.getDisponibleAntes(),
                movement.getDisponibleDespues(), movement.getOrdenTrabajoId(), movement.getMotivo(),
                movement.getResponsable(), movement.getFecha());
    }
}
