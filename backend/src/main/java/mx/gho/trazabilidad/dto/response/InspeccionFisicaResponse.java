package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.InspeccionFisica;

import java.time.LocalDateTime;

public record InspeccionFisicaResponse(
        Long id,
        Long unidadId,
        String unidadClave,
        Long discoId,
        String discoClave,
        Long bandejaId,
        String bandejaCodigoQr,
        String autor,
        String resultado,
        String estadoDisco,
        String estadoBandeja,
        String estadoConexiones,
        String estadoGrabador,
        String estadoIdentificacion,
        String observaciones,
        LocalDateTime fechaCreacion
) {
    public static InspeccionFisicaResponse from(InspeccionFisica inspection) {
        return new InspeccionFisicaResponse(
                inspection.getId(),
                inspection.getUnidad().getId(),
                inspection.getUnidad().getClave(),
                inspection.getDisco() == null ? null : inspection.getDisco().getId(),
                inspection.getDisco() == null ? null : inspection.getDisco().getClave(),
                inspection.getBandeja() == null ? null : inspection.getBandeja().getId(),
                inspection.getBandeja() == null ? null : inspection.getBandeja().getCodigoQr(),
                inspection.getAutor(),
                inspection.getResultado(),
                inspection.getEstadoDisco(),
                inspection.getEstadoBandeja(),
                inspection.getEstadoConexiones(),
                inspection.getEstadoGrabador(),
                inspection.getEstadoIdentificacion(),
                inspection.getObservaciones(),
                inspection.getFechaCreacion());
    }
}
