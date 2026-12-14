package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Usuario;

import java.time.LocalDateTime;

public record UsuarioResponse(Long id, String nombre, String username, String rol, boolean activo,
        LocalDateTime fechaCreacion, Long terminalId, String terminalNombre) {
    public static UsuarioResponse from(Usuario usuario) {
        return new UsuarioResponse(usuario.getId(), usuario.getNombre(), usuario.getUsername(),
                usuario.getRol().getNombre(), usuario.isActivo(), usuario.getFechaCreacion(),
                usuario.getTerminal() == null ? null : usuario.getTerminal().getId(),
                usuario.getTerminal() == null ? null : usuario.getTerminal().getNombre());
    }
}