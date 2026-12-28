package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Usuario;

import java.time.LocalDateTime;

public record UsuarioResponse(Long id, String nombre, String username, String rol, boolean activo,
        LocalDateTime fechaCreacion, Long terminalId, String terminalNombre,
        Long jefeId, String jefeNombre, Long regionId, String regionNombre, boolean debeCambiarPassword) {
    public UsuarioResponse(Long id, String nombre, String username, String rol, boolean activo,
            LocalDateTime fechaCreacion, Long terminalId, String terminalNombre) {
        this(id, nombre, username, rol, activo, fechaCreacion, terminalId, terminalNombre,
                null, null, null, null, false);
    }

    public static UsuarioResponse from(Usuario usuario) {
        var terminal = usuario.getTerminal();
        var manager = usuario.getJefe();
        return new UsuarioResponse(usuario.getId(), usuario.getNombre(), usuario.getUsername(),
                usuario.getRol().getNombre(), usuario.isActivo(), usuario.getFechaCreacion(),
                terminal == null ? null : terminal.getId(),
                terminal == null ? null : terminal.getNombre(),
                manager == null ? null : manager.getId(),
                manager == null ? null : manager.getNombre(),
                terminal == null || terminal.getRegion() == null ? null : terminal.getRegion().getId(),
                terminal == null || terminal.getRegion() == null ? null : terminal.getRegion().getNombre(),
                usuario.isDebeCambiarPassword());
    }
}