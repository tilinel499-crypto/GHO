package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Unidad;

import java.util.stream.Collectors;
import java.util.stream.Stream;

public record DiscoUbicacionResponse(
        Long discoId,
        String discoClave,
        String terminal,
        String unidadClave,
        String unidadNombre,
        String ubicacion,
        String chofer) {

    public static DiscoUbicacionResponse from(Disco disk) {
        Unidad unit = disk.getUnidadActual();
        String terminal = disk.getTerminalActual() == null
                ? disk.getTerminalNombre()
                : disk.getTerminalActual().getNombre();
        String unitKey = unit == null ? disk.getUnidadClave() : unit.getClave();
        String location = Stream.of(disk.getUbicacionResguardo(), disk.getEdificio(), disk.getCuarto(),
                        disk.getRack(), disk.getGrabador(), disk.getBahia())
                .filter(value -> value != null && !value.isBlank())
                .collect(Collectors.joining(" · "));
        return new DiscoUbicacionResponse(
                disk.getId(),
                disk.getClave(),
                terminal,
                unitKey,
                unit == null ? null : unit.getNombre(),
                location.isBlank() ? null : location,
                unit == null ? null : unit.getOperadorActual());
    }
}