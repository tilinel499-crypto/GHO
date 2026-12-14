package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.EventoOperativo;

import java.time.LocalDateTime;

public record EventoOperativoResponse(
		Long id,
		String entidadTipo,
		String entidadId,
		String accion,
		String usuario,
		String valorAnterior,
		String valorNuevo,
		String nota,
		LocalDateTime fecha,
		String ipOrigen,
		String agenteUsuario
) {
	public static EventoOperativoResponse from(EventoOperativo event) {
		return new EventoOperativoResponse(event.getId(), event.getEntidadTipo(), event.getEntidadId(),
				event.getAccion(), event.getUsuario(), event.getValorAnterior(), event.getValorNuevo(),
				event.getNota(), event.getFecha(), event.getIpOrigen(), event.getAgenteUsuario());
	}
}
