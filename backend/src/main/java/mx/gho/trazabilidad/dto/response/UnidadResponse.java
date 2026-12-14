package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Unidad;

import java.time.LocalDateTime;

public record UnidadResponse(
        Long id,
        String clave,
        String nombre,
        String estado,
        boolean activo,
        Long terminalId,
        String terminalNombre,
        String operador,
        LocalDateTime fechaCreacion
) {
    public static UnidadResponse from(Unidad unit) {
        return new UnidadResponse(
                unit.getId(),
                unit.getClave(),
                unit.getNombre(),
                unit.getEstado(),
                unit.isActivo(),
                unit.getTerminal() == null ? null : unit.getTerminal().getId(),
                unit.getTerminal() == null ? null : unit.getTerminal().getNombre(),
                unit.getOperadorActual(),
                unit.getFechaCreacion());
    }
}
