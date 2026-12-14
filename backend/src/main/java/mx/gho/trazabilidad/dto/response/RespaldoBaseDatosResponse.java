package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.RespaldoBaseDatos;

import java.time.LocalDateTime;
import java.util.List;

public record RespaldoBaseDatosResponse(
        Long id,
        String nombreArchivo,
        String baseDatos,
        String estado,
        Long tamanoBytes,
        String sha256,
        String creadoPor,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        LocalDateTime fechaVerificacion,
        String detalle,
        List<PruebaRestauracionResponse> pruebasRestauracion
) {
    public static RespaldoBaseDatosResponse from(RespaldoBaseDatos backup, List<PruebaRestauracionResponse> tests) {
        return new RespaldoBaseDatosResponse(backup.getId(), backup.getNombreArchivo(), backup.getBaseDatos(),
                backup.getEstado(), backup.getTamanoBytes(), backup.getSha256(), backup.getCreadoPor(),
                backup.getFechaInicio(), backup.getFechaFin(), backup.getFechaVerificacion(), backup.getDetalle(), tests);
    }
}
