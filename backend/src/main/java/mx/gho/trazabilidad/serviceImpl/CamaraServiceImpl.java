package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Camara;
import mx.gho.trazabilidad.repository.CamaraRepository;
import mx.gho.trazabilidad.service.CamaraService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CamaraServiceImpl implements CamaraService {

    private final CamaraRepository camaraRepository;

    public CamaraServiceImpl(CamaraRepository camaraRepository) {
        this.camaraRepository = camaraRepository;
    }

    @Override
    public List<Camara> findAll() {
        return camaraRepository.findAll();
    }

    @Override
    public Camara findById(Long id) {
        return camaraRepository.findById(id).orElse(null);
    }

    @Override
    public Camara save(Camara camara) {
        return camaraRepository.save(camara);
    }

    @Override
    public Camara update(Long id, Camara camara) {
        Camara actual = camaraRepository.findById(id).orElseThrow(() -> new RuntimeException("Cámara no encontrada"));
        actual.setClave(camara.getClave());
        actual.setMarca(camara.getMarca());
        actual.setModelo(camara.getModelo());
        actual.setTipo(camara.getTipo());
        actual.setIp(camara.getIp());
        actual.setUbicacion(camara.getUbicacion());
        actual.setEstado(camara.getEstado());
        actual.setActivo(camara.isActivo());
        actual.setTerminal(camara.getTerminal());
        actual.setGrabador(camara.getGrabador());
        return camaraRepository.save(actual);
    }

    @Override
    public void delete(Long id) {
        camaraRepository.deleteById(id);
    }

    @Override
    public List<Camara> findByTerminalId(Long terminalId) {
        return camaraRepository.findByTerminalId(terminalId);
    }

    @Override
    public List<Camara> findByGrabadorId(Long grabadorId) {
        return camaraRepository.findByGrabadorId(grabadorId);
    }

    @Override
    public Camara findByClave(String clave) {
        return camaraRepository.findByClave(clave).orElse(null);
    }
}
