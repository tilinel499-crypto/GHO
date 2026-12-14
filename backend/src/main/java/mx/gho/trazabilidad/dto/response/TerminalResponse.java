package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Terminal;

import java.time.LocalDateTime;

public record TerminalResponse(
        Long id,
        String nombre,
        String codigo,
        String ubicacion,
        String estado,
        boolean activo,
        LocalDateTime fechaCreacion
) {
    public static TerminalResponse from(Terminal terminal) {
        return new TerminalResponse(
                terminal.getId(),
                terminal.getNombre(),
                terminal.getCodigo(),
                terminal.getUbicacion(),
                terminal.getEstado(),
                terminal.isActivo(),
                terminal.getFechaCreacion()
        );
    }
}
