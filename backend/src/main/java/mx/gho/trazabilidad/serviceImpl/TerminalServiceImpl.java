package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.service.TerminalService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class TerminalServiceImpl implements TerminalService {

    private final TerminalRepository terminalRepository;

    public TerminalServiceImpl(TerminalRepository terminalRepository) {
        this.terminalRepository = terminalRepository;
    }

    @Override
    public List<Terminal> findAll() {
        return terminalRepository.findAll();
    }

    @Override
    public Terminal findById(Long id) {
        return terminalRepository.findById(id).orElse(null);
    }

    @Override
    public Terminal save(Terminal terminal) {
        return terminalRepository.save(terminal);
    }

    @Override
    public Terminal update(Long id, Terminal terminal) {
        Terminal actual = terminalRepository.findById(id).orElseThrow(() -> new RuntimeException("Terminal no encontrada"));

        actual.setNombre(terminal.getNombre());
        actual.setUbicacion(terminal.getUbicacion());
        actual.setEstado(terminal.getEstado());
        actual.setActivo(terminal.isActivo());

        return terminalRepository.save(actual);
    }

    @Override
    public void delete(Long id) {
        terminalRepository.deleteById(id);
    }

    @Override
    public List<Terminal> findByEstado(String estado) {
        return terminalRepository.findByEstado(estado);
    }

    @Override
    public Terminal findByNombre(String nombre) {
        return terminalRepository.findByNombre(nombre).orElse(null);
    }
}