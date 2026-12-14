package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.RegistroCapturaQr;

import java.time.LocalDateTime;

public record CapturaQrResponse(
	Long id,
	Long discoId,
	String discoClave,
	String numeroUnidad,
	String terminalOrigen,
	String destino,
	String nombreChofer,
	boolean tieneIncidencia,
	boolean atendioRevision,
	String tipoIncidencia,
	String descripcionIncidencia,
	Long incidenciaId,
	String capturadoPor,
	LocalDateTime fechaRegistro
) {
	public static CapturaQrResponse from(RegistroCapturaQr registro) {
		return new CapturaQrResponse(
				registro.getId(),
				registro.getDisco().getId(),
				registro.getDisco().getClave(),
				registro.getNumeroUnidad(),
				registro.getTerminalOrigen(),
				registro.getDestino(),
				registro.getNombreChofer(),
				registro.isTieneIncidencia(),
				registro.isAtendioRevision(),
				registro.getTipoIncidencia(),
				registro.getDescripcionIncidencia(),
				registro.getIncidencia() == null ? null : registro.getIncidencia().getId(),
				registro.getCapturadoPor(),
				registro.getFechaRegistro());
	}
}
