package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Usuario;

public record IntegridadTecnicoResponse(Long id, String nombre, String username) {
    public static IntegridadTecnicoResponse from(Usuario usuario) {
        return new IntegridadTecnicoResponse(usuario.getId(), usuario.getNombre(), usuario.getUsername());
    }
}
