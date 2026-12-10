package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.Camara;

import java.util.List;

public interface CamaraService {
    List<Camara> findAll();
    Camara findById(Long id);
    Camara save(Camara camara);
    Camara update(Long id, Camara camara);
    void delete(Long id);
    List<Camara> findByTerminalId(Long terminalId);
    List<Camara> findByGrabadorId(Long grabadorId);
    Camara findByClave(String clave);
}
