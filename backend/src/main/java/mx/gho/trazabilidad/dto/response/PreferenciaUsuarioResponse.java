package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.PreferenciaUsuario;

import java.time.LocalDateTime;

public record PreferenciaUsuarioResponse(String tipo, String clave, String valor, LocalDateTime actualizado) {
	public static PreferenciaUsuarioResponse from(PreferenciaUsuario preference) {
		return new PreferenciaUsuarioResponse(preference.getTipo(), preference.getClave(),
				preference.getValor(), preference.getActualizado());
	}
}
