package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ComentarioOperativo;

import java.time.LocalDateTime;

public record ComentarioOperativoResponse(Long id, String tipo, String idRegistro, String usuario,
		String contenido, LocalDateTime fecha, Long comentarioPadreId, boolean importante, boolean privado) {
	public static ComentarioOperativoResponse from(ComentarioOperativo comment) {
		return new ComentarioOperativoResponse(comment.getId(), comment.getTipoObjetivo(), comment.getIdObjetivo(),
				comment.getUsuario(), comment.getContenido(), comment.getFecha(), comment.getComentarioPadreId(),
				comment.isImportante(), comment.isPrivado());
	}
}
