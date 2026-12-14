package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.PoliticaPreventiva;

import java.time.LocalDateTime;

public record PoliticaPreventivaResponse(
        Integer temperaturaMaximaC,
        Integer sectoresDanadosDesde,
        Long horasUsoDesde,
        boolean activo,
        String actualizadoPor,
        LocalDateTime fechaActualizacion
) {
    public static PoliticaPreventivaResponse from(PoliticaPreventiva policy) {
        return new PoliticaPreventivaResponse(policy.getTemperaturaMaximaC(),
                policy.getSectoresDanadosDesde(), policy.getHorasUsoDesde(), policy.isActivo(),
                policy.getActualizadoPor(), policy.getFechaActualizacion());
    }
}
