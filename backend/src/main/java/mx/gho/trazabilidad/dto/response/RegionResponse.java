package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Region;

public record RegionResponse(Long id, String codigo, String nombre, boolean activa) {
    public static RegionResponse from(Region region) {
        return new RegionResponse(region.getId(), region.getCodigo(), region.getNombre(), region.isActiva());
    }
}
