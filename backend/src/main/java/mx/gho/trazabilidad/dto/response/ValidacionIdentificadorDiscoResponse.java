package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.ValidacionIdentificadorDisco;

import java.time.LocalDateTime;

public record ValidacionIdentificadorDiscoResponse(
        Long id,
        String identificador,
        Long discoExistenteId,
        String claveExistente,
        String marcaPropuesta,
        String modeloPropuesto,
        String numeroSeriePropuesto,
        String terminalPropuesta,
        String reportadoPor,
        LocalDateTime fechaRegistro,
        String estado
) {
    public static ValidacionIdentificadorDiscoResponse from(ValidacionIdentificadorDisco validation) {
        return new ValidacionIdentificadorDiscoResponse(
                validation.getId(),
                validation.getIdentificador(),
                validation.getDiscoExistente() == null ? null : validation.getDiscoExistente().getId(),
                validation.getDiscoExistente() == null ? null : validation.getDiscoExistente().getClave(),
                validation.getMarcaPropuesta(),
                validation.getModeloPropuesto(),
                validation.getNumeroSeriePropuesto(),
                validation.getTerminalPropuesta(),
                validation.getReportadoPor(),
                validation.getFechaRegistro(),
                validation.getEstado());
    }
}
