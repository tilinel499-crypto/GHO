package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.entity.Terminal;

import java.time.LocalDateTime;
import java.util.List;

public record UsuarioResponse(Long id, String nombre, String username, String rol, boolean activo,
        LocalDateTime fechaCreacion, Long terminalId, String terminalNombre,
        Long jefeId, String jefeNombre, Long regionId, String regionNombre, boolean debeCambiarPassword,
        List<Long> terminalesACargoIds) {
    public UsuarioResponse(Long id, String nombre, String username, String rol, boolean activo,
            LocalDateTime fechaCreacion, Long terminalId, String terminalNombre) {
        this(id, nombre, username, rol, activo, fechaCreacion, terminalId, terminalNombre,
                null, null, null, null, false, List.of());
    }

    public static UsuarioResponse from(Usuario usuario) {
        var terminal = usuario.getTerminal();
        var manager = usuario.getJefe();
        List<Long> terminalsInCharge = "Jefe".equals(usuario.getRol().getNombre())
                ? usuario.getTerminalesACargo().stream().map(Terminal::getId).sorted().toList()
                : List.of();
        return new UsuarioResponse(usuario.getId(), usuario.getNombre(), usuario.getUsername(),
                usuario.getRol().getNombre(), usuario.isActivo(), usuario.getFechaCreacion(),
                terminal == null ? null : terminal.getId(),
                terminal == null ? null : terminal.getNombre(),
                manager == null ? null : manager.getId(),
                manager == null ? null : manager.getNombre(),
                terminal == null || terminal.getRegion() == null ? null : terminal.getRegion().getId(),
                terminal == null || terminal.getRegion() == null ? null : terminal.getRegion().getNombre(),
                usuario.isDebeCambiarPassword(),
                terminalsInCharge);
    }
}