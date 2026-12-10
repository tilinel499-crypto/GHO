package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.Unidad;

import java.util.List;

public interface UnidadService {
    List<Unidad> findAll();

    Unidad findById(Long id);

    Unidad save(Unidad unidad);

    Unidad update(Long id, Unidad unidad);

    void delete(Long id);

    List<Unidad> findByEstado(String estado);

    Unidad findByClave(String clave);
}
