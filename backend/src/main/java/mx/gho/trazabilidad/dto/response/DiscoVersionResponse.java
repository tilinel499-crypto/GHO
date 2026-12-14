package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.VersionDisco;

import java.time.LocalDateTime;

public record DiscoVersionResponse(Long id, String usuario, String motivo, LocalDateTime fecha, String snapshotJson) {
	public static DiscoVersionResponse from(VersionDisco version) {
		return new DiscoVersionResponse(version.getId(), version.getUsuario(), version.getMotivo(), version.getFecha(),
				version.getSnapshotJson());
	}
}
