package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.Grabador;

import java.util.List;

public interface GrabadorService {
    List<Grabador> findAll();
    Grabador findById(Long id);
    Grabador save(Grabador grabador);
    Grabador update(Long id, Grabador grabador);
    void delete(Long id);
    List<Grabador> findByTerminalId(Long terminalId);
    Grabador findByTipoAndMarcaAndModelo(String tipo, String marca, String modelo);
}
