package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Grabador;

public record GrabadorOpcionResponse(
        Long id,
        String nombre,
        String terminal,
        String unidad,
        int capacidadMaxima,
        boolean activo
) {
    public static GrabadorOpcionResponse from(Grabador grabador) {
        String nombre = String.join(" ", grabador.getTipo(), grabador.getMarca(), grabador.getModelo()).trim();
        return new GrabadorOpcionResponse(
                grabador.getId(),
                nombre,
                grabador.getTerminal() == null ? "" : grabador.getTerminal().getNombre(),
                grabador.getUnidad() == null ? "" : grabador.getUnidad().getClave(),
                grabador.getCapacidadMaxima() == null ? 0 : grabador.getCapacidadMaxima(),
                grabador.isActivo());
    }
}
