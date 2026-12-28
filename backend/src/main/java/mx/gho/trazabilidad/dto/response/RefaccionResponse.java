package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Refaccion;

import java.time.LocalDateTime;

public record RefaccionResponse(
        Long id,
        String codigo,
        String nombre,
        String categoria,
        String terminal,
        String unidadMedida,
        String proveedor,
        int stockActual,
        int cantidadReservada,
        int stockDisponible,
        int stockMinimo,
        int puntoReorden,
        int stockMaximo,
        int cantidadSugeridaReposicion,
        String estadoStock,
        LocalDateTime fechaActualizacion
) {
    public static RefaccionResponse from(Refaccion part, int reserved) {
        int available = part.getStockActual() - reserved;
        String status = available == 0 ? "SIN_STOCK"
                : available < part.getStockMinimo() ? "BAJO_MINIMO"
                : available <= part.getPuntoReorden() ? "REORDENAR" : "NORMAL";
        return new RefaccionResponse(part.getId(), part.getCodigo(), part.getNombre(), part.getCategoria(),
                part.getTerminal(), part.getUnidadMedida(), part.getProveedor(), part.getStockActual(),
                reserved, available, part.getStockMinimo(), part.getPuntoReorden(), part.getStockMaximo(),
                Math.max(0, part.getStockMaximo() - available), status, part.getFechaActualizacion());
    }
}
