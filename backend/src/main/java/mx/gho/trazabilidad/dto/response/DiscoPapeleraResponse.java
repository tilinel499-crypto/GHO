package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Disco;

import java.time.LocalDateTime;

public record DiscoPapeleraResponse(
		Long id,
		String clave,
		String numeroSerie,
		String estado,
		LocalDateTime fechaEliminacion,
		String eliminadoPor,
		String motivo
) {
	public static DiscoPapeleraResponse from(Disco disco) {
		return new DiscoPapeleraResponse(disco.getId(), disco.getClave(), disco.getNumeroSerie(), disco.getEstado(),
				disco.getFechaEliminacion(), disco.getEliminadoPor(), disco.getMotivoEliminacion());
	}
}
