package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.OperacionDiariaTecnica;

import java.time.LocalDateTime;

public record OperacionDiariaTecnicaResponse(
        Long id,
        Long unidadId,
        String unidadClave,
        String unidadNombre,
        Long bandejaId,
        String bandejaCodigoQr,
        String bandejaPosicion,
        Long discoBajaId,
        String discoBajaClave,
        String estadoDiscoBaja,
        Long discoSubeId,
        String discoSubeClave,
        String estadoDiscoSube,
        String posicionDisco,
        String placa,
        boolean discoBajaVerificadoFisicamente,
        String chofer,
        String destino,
        String ubicacionResguardo,
        String observacion,
        String detalleObservacion,
        String responsable,
        LocalDateTime fecha
) {
    public static OperacionDiariaTecnicaResponse from(OperacionDiariaTecnica operation) {
        return new OperacionDiariaTecnicaResponse(
                operation.getId(),
                operation.getUnidad().getId(),
                operation.getUnidad().getClave(),
                operation.getUnidad().getNombre(),
                operation.getBandeja() == null ? null : operation.getBandeja().getId(),
                operation.getBandeja() == null ? null : operation.getBandeja().getCodigoQr(),
                operation.getBandeja() == null ? null : operation.getBandeja().getPosicion(),
                operation.getDiscoBaja().getId(),
                operation.getDiscoBaja().getClave(),
                operation.getEstadoDiscoBaja(),
                operation.getDiscoSube().getId(),
                operation.getDiscoSube().getClave(),
                operation.getEstadoDiscoSube(),
                operation.getPosicionDisco(),
                operation.getPlaca(),
                operation.isDiscoBajaVerificadoFisicamente(),
                operation.getChofer(),
                operation.getDestino(),
                operation.getUbicacionResguardo(),
                operation.getObservacion(),
                operation.getDetalleObservacion(),
                operation.getResponsable(),
                operation.getFecha());
    }
}
