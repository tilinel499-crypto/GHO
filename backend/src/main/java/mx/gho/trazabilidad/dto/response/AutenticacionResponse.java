package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Usuario;

public record AutenticacionResponse(
        Long id,
        String nombre,
        String username,
        String rol,
        boolean activo,
        boolean autenticado
) {
    public static AutenticacionResponse from(Usuario usuario) {
        if (usuario == null) {
            return null;
        }

        return new AutenticacionResponse(
                usuario.getId(),
                usuario.getNombre(),
                usuario.getUsername(),
                usuario.getRol() != null ? usuario.getRol().getNombre() : "SIN_ROL",
                usuario.isActivo(),
                true
        );
    }
}
