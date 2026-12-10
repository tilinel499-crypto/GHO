package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.Disco;
import java.util.List;
import java.util.Optional;



public interface DiscoService {

    List<Disco> findAll();
    Disco findById(Long id);
    Disco save(Disco disco);
    Disco update(Long id, Disco disco);
    void delete(Long id);
    List<Disco> findByEstado(String estado);
    Disco findByClave(String clave);
    Optional<Disco> findByNumeroSerie(String numeroSerie);


}
