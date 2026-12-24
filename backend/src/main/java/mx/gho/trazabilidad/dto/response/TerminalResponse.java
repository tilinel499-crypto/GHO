package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Terminal;

import java.time.LocalDateTime;

public record TerminalResponse(
        Long id,
        String nombre,
        String codigo,
        String ubicacion,
        String logoUrl,
        String estado,
        boolean activo,
        LocalDateTime fechaCreacion,
        Long regionId,
        String regionNombre
) {
    public static TerminalResponse from(Terminal terminal) {
        return new TerminalResponse(
                terminal.getId(),
                terminal.getNombre(),
                terminal.getCodigo(),
                terminal.getUbicacion(),
                terminal.getLogoPath() == null ? null : "/api/terminales/" + terminal.getId() + "/logo",
                terminal.getEstado(),
                terminal.isActivo(),
                terminal.getFechaCreacion(),
                terminal.getRegion() == null ? null : terminal.getRegion().getId(),
                terminal.getRegion() == null ? null : terminal.getRegion().getNombre()
        );
    }
}
