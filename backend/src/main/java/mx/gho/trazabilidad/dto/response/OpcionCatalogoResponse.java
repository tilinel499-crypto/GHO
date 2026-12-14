package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.OpcionCatalogo;

import java.time.LocalDateTime;

public record OpcionCatalogoResponse(
		Long id,
		String catalogo,
		String valor,
		String creadaPor,
		LocalDateTime fechaCreacion
) {
	public static OpcionCatalogoResponse from(OpcionCatalogo option) {
		return new OpcionCatalogoResponse(option.getId(), option.getCatalogo(), option.getValor(),
				option.getCreadaPor(), option.getFechaCreacion());
	}
}
