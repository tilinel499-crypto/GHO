package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.service.GrabadorService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class GrabadorServiceImpl implements GrabadorService {

    private final GrabadorRepository grabadorRepository;

    public GrabadorServiceImpl(GrabadorRepository grabadorRepository) {
        this.grabadorRepository = grabadorRepository;
    }

    @Override
    public List<Grabador> findAll() {
        return grabadorRepository.findAll();
    }

    @Override
    public Grabador findById(Long id) {
        return grabadorRepository.findById(id).orElse(null);
    }

    @Override
    public Grabador save(Grabador grabador) {
        return grabadorRepository.save(grabador);
    }

    @Override
    public Grabador update(Long id, Grabador grabador) {
        Grabador actual = grabadorRepository.findById(id).orElseThrow(() -> new RuntimeException("Grabador no encontrado"));
        actual.setTipo(grabador.getTipo());
        actual.setMarca(grabador.getMarca());
        actual.setModelo(grabador.getModelo());
        actual.setIp(grabador.getIp());
        actual.setUbicacion(grabador.getUbicacion());
        actual.setActivo(grabador.isActivo());
        actual.setCapacidadMaxima(grabador.getCapacidadMaxima());
        actual.setTerminal(grabador.getTerminal());
        return grabadorRepository.save(actual);
    }

    @Override
    public void delete(Long id) {
        grabadorRepository.deleteById(id);
    }

    @Override
    public List<Grabador> findByTerminalId(Long terminalId) {
        return grabadorRepository.findByTerminalId(terminalId);
    }

    @Override
    public Grabador findByTipoAndMarcaAndModelo(String tipo, String marca, String modelo) {
        return grabadorRepository.findByTipoAndMarcaAndModelo(tipo, marca, modelo).orElse(null);
    }
}
