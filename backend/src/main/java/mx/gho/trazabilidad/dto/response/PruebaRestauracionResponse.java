package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.PruebaRestauracionRespaldo;

import java.time.LocalDateTime;

public record PruebaRestauracionResponse(
        Long id,
        String destino,
        String resultado,
        String evidencia,
        String verificadoPor,
        LocalDateTime fechaPrueba
) {
    public static PruebaRestauracionResponse from(PruebaRestauracionRespaldo test) {
        return new PruebaRestauracionResponse(test.getId(), test.getDestino(), test.getResultado(),
                test.getEvidencia(), test.getVerificadoPor(), test.getFechaPrueba());
    }
}
