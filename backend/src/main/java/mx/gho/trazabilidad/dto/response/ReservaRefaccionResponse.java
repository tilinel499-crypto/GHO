package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ReservaRefaccion;

import java.time.LocalDateTime;

public record ReservaRefaccionResponse(
        Long id,
        Long refaccionId,
        String codigo,
        String nombre,
        String terminal,
        Long ordenTrabajoId,
        String ordenTitulo,
        int cantidadReservada,
        int cantidadConsumida,
        int cantidadPendiente,
        String estado,
        String motivo,
        String responsable,
        LocalDateTime fechaReserva,
        LocalDateTime fechaCierre
) {
    public static ReservaRefaccionResponse from(ReservaRefaccion reservation) {
        return new ReservaRefaccionResponse(reservation.getId(), reservation.getRefaccion().getId(),
                reservation.getRefaccion().getCodigo(), reservation.getRefaccion().getNombre(),
                reservation.getRefaccion().getTerminal(), reservation.getOrdenTrabajo().getId(),
                reservation.getOrdenTrabajo().getTitulo(), reservation.getCantidadReservada(),
                reservation.getCantidadConsumida(), reservation.getCantidadPendiente(), reservation.getEstado(),
                reservation.getMotivo(), reservation.getResponsable(), reservation.getFechaReserva(),
                reservation.getFechaCierre());
    }
}
