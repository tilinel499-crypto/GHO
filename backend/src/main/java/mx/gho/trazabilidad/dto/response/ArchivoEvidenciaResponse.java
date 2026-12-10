package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ArchivoEvidencia;

import java.time.LocalDateTime;

public record ArchivoEvidenciaResponse(
		Long id,
		String tipoObjetivo,
		String idObjetivo,
		String nombre,
		String tipoContenido,
		long tamano,
		String usuario,
		LocalDateTime fecha
) {
	public static ArchivoEvidenciaResponse from(ArchivoEvidencia archivo) {
		return new ArchivoEvidenciaResponse(archivo.getId(), archivo.getTipoObjetivo(), archivo.getIdObjetivo(),
				archivo.getNombreOriginal(), archivo.getTipoContenido(), archivo.getTamano(),
				archivo.getUsuario(), archivo.getFechaCreacion());
	}
}
