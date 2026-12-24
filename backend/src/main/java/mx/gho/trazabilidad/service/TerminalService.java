package mx.gho.trazabilidad.service;

import mx.gho.trazabilidad.entity.Terminal;
import java.util.List;

public interface TerminalService {
    List<Terminal> findAll();
    Terminal findById(Long id);
    Terminal save(Terminal terminal);
    Terminal update(Long id, Terminal terminal);
    void delete(Long id);
    List<Terminal> findByEstado(String estado);
    Terminal findByNombre(String nombre);
    Terminal assignRegion(Long terminalId, Long regionId);
}