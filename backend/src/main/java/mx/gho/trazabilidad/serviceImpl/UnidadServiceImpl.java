package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.UnidadService;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class UnidadServiceImpl implements UnidadService {

    private final UnidadRepository unidadRepository;

    public UnidadServiceImpl(UnidadRepository unidadRepository) {
        this.unidadRepository = unidadRepository;
    }

    @Override
    public List<Unidad> findAll() {
        return unidadRepository.findAll();
    }

    @Override
    public Unidad findById(Long id) {
        return unidadRepository.findById(id).orElse(null);
    }

    @Override
    public Unidad save(Unidad unidad) {
        return unidadRepository.save(unidad);
    }

    @Override
    public Unidad update(Long id, Unidad unidad) {
        Unidad actual = unidadRepository.findById(id).orElseThrow(() -> new RuntimeException("Unidad no encontrada"));

        actual.setClave(unidad.getClave());
        actual.setNombre(unidad.getNombre());
        actual.setEstado(unidad.getEstado());
        actual.setActivo(unidad.isActivo());

        return unidadRepository.save(actual);
    }

    @Override
    public void delete(Long id) {
        unidadRepository.deleteById(id);
    }

    @Override
    public List<Unidad> findByEstado(String estado) {
        return unidadRepository.findByEstado(estado);
    }

    @Override
    public Unidad findByClave(String clave) {
        return unidadRepository.findByClave(clave).orElse(null);
    }
}