package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.MetadatoGrabacion;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record MetadatoGrabacionResponse(
        Long id,
        Long discoId,
        String discoClave,
        Long unidadId,
        String unidadClave,
        Long revisionId,
        LocalDateTime fechaInicio,
        LocalDateTime fechaFin,
        Integer camarasDetectadas,
        BigDecimal espacioOcupadoGb,
        BigDecimal espacioDisponibleGb,
        LocalDateTime fechaConsulta,
        String estadoGrabacion,
        String observaciones,
        String responsable
) {
    public static MetadatoGrabacionResponse from(MetadatoGrabacion item) {
        return new MetadatoGrabacionResponse(
                item.getId(),
                item.getDisco().getId(),
                item.getDisco().getClave(),
                item.getUnidad() == null ? null : item.getUnidad().getId(),
                item.getUnidad() == null ? null : item.getUnidad().getClave(),
                item.getRevision() == null ? null : item.getRevision().getId(),
                item.getFechaInicio(),
                item.getFechaFin(),
                item.getCamarasDetectadas(),
                item.getEspacioOcupadoGb(),
                item.getEspacioDisponibleGb(),
                item.getFechaConsulta(),
                item.getEstadoGrabacion(),
                item.getObservaciones(),
                item.getResponsable()
        );
    }
}
