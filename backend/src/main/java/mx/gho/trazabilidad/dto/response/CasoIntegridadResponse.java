package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.CasoIntegridad;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record CasoIntegridadResponse(
        Long id,
        String reglaCodigo,
        String severidad,
        String entidadTipo,
        String entidadId,
        String resumen,
        String evidencia,
        String estado,
        LocalDateTime fechaPrimeraDeteccion,
        LocalDateTime ultimaDeteccion,
        int ocurrencias,
        String resueltoPor,
        LocalDateTime fechaResolucion,
        String notaResolucion,
        String tecnicoAsignado,
        String asignadoPor,
        LocalDateTime fechaAsignacion,
        LocalDate fechaObjetivo
) {
    public static CasoIntegridadResponse from(CasoIntegridad caso) {
        return new CasoIntegridadResponse(caso.getId(), caso.getReglaCodigo(), caso.getSeveridad(),
                caso.getEntidadTipo(), caso.getEntidadId(), caso.getResumen(), caso.getEvidencia(),
                caso.getEstado(), caso.getFechaPrimeraDeteccion(), caso.getUltimaDeteccion(),
                caso.getOcurrencias(), caso.getResueltoPor(), caso.getFechaResolucion(), caso.getNotaResolucion(),
                caso.getTecnicoAsignado(), caso.getAsignadoPor(), caso.getFechaAsignacion(),
                caso.getFechaObjetivo());
    }
}
