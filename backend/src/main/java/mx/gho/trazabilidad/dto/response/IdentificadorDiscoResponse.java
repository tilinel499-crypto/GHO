package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.IdentificadorDisco;

import java.time.LocalDateTime;

public record IdentificadorDiscoResponse(
        Long id,
        Long discoId,
        String tipo,
        String valorOriginal,
        String valorNormalizado,
        boolean principal,
        boolean activo,
        LocalDateTime fechaRegistro,
        String registradoPor
) {
    public static IdentificadorDiscoResponse from(IdentificadorDisco identificador) {
        return new IdentificadorDiscoResponse(
                identificador.getId(),
                identificador.getDisco().getId(),
                identificador.getTipo().name(),
                identificador.getValorOriginal(),
                identificador.getValorNormalizado(),
                identificador.isPrincipal(),
                identificador.isActivo(),
                identificador.getFechaRegistro(),
                identificador.getRegistradoPor());
    }
}
