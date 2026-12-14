package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Unidad;

public record UnidadOpcionResponse(Long id, String clave, String nombre, String terminalNombre, String operador) {
    public static UnidadOpcionResponse from(Unidad unidad) {
        return new UnidadOpcionResponse(unidad.getId(), unidad.getClave(), unidad.getNombre(),
                unidad.getTerminal() == null ? null : unidad.getTerminal().getNombre(),
                unidad.getOperadorActual());
    }
}
