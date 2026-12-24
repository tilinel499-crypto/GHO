package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Terminal;

public record TerminalDestinoTrasladoResponse(Long id, String nombre, Long regionId, String regionNombre) {
    public static TerminalDestinoTrasladoResponse from(Terminal terminal) {
        return new TerminalDestinoTrasladoResponse(
                terminal.getId(),
                terminal.getNombre(),
                terminal.getRegion().getId(),
                terminal.getRegion().getNombre());
    }
}
