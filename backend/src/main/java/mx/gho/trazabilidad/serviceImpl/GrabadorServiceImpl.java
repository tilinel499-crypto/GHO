package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.DiscoRepository;
import mx.gho.trazabilidad.repository.GrabadorRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.service.GrabadorService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Objects;

@Service
public class GrabadorServiceImpl implements GrabadorService {

    private final GrabadorRepository grabadorRepository;
    private final DiscoRepository discoRepository;
    private final UnidadRepository unidadRepository;
    private final BandejaRepository bandejaRepository;

    public GrabadorServiceImpl(
            GrabadorRepository grabadorRepository,
            DiscoRepository discoRepository,
            UnidadRepository unidadRepository,
            BandejaRepository bandejaRepository) {
        this.grabadorRepository = grabadorRepository;
        this.discoRepository = discoRepository;
        this.unidadRepository = unidadRepository;
        this.bandejaRepository = bandejaRepository;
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
    @Transactional
    public Grabador save(Grabador grabador) {
        validateUnitAssociation(grabador, null);
        return grabadorRepository.save(grabador);
    }

    @Override
    @Transactional
    public Grabador update(Long id, Grabador grabador) {
        Grabador actual = grabadorRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Grabador no encontrado"));
        if (grabador.getTerminal() == null) {
            grabador.setTerminal(actual.getTerminal());
        }
        if (grabador.getUnidad() == null) {
            grabador.setUnidad(actual.getUnidad());
        }

        boolean hasTrays = bandejaRepository.existsByGrabadorId(id);
        if (hasTrays
                && (!Objects.equals(actual.getTerminal() == null ? null : actual.getTerminal().getId(),
                        grabador.getTerminal() == null ? null : grabador.getTerminal().getId())
                || !Objects.equals(actual.getUnidad() == null ? null : actual.getUnidad().getId(),
                        grabador.getUnidad() == null ? null : grabador.getUnidad().getId()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede cambiar la unidad o terminal de un grabador con bandejas registradas.");
        }
        validateUnitAssociation(grabador, id);

        List<Disco> assignedDisks = discoRepository.findByGrabadorActualId(id);
        if (!assignedDisks.isEmpty()
                && !Objects.equals(actual.getTerminal() == null ? null : actual.getTerminal().getId(),
                        grabador.getTerminal() == null ? null : grabador.getTerminal().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Desasocia o traslada los discos antes de cambiar la terminal del grabador.");
        }
        int nextCapacity = grabador.getCapacidadMaxima() == null ? 8 : grabador.getCapacidadMaxima();
        if (assignedDisks.stream().anyMatch(disk -> bayNumber(disk) > nextCapacity)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La capacidad no puede reducirse por debajo de una bandeja ocupada.");
        }
        if (bandejaRepository.findAllByGrabadorId(id).stream()
                .anyMatch(tray -> trayNumber(tray.getPosicion()) > nextCapacity)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La capacidad no puede reducirse por debajo de una bandeja registrada.");
        }
        actual.setTipo(grabador.getTipo());
        actual.setMarca(grabador.getMarca());
        actual.setModelo(grabador.getModelo());
        actual.setIp(grabador.getIp());
        actual.setUbicacion(grabador.getUbicacion());
        actual.setActivo(grabador.isActivo());
        actual.setCapacidadMaxima(grabador.getCapacidadMaxima());
        actual.setTerminal(grabador.getTerminal());
        actual.setUnidad(grabador.getUnidad());
        return grabadorRepository.save(actual);
    }

    private int bayNumber(Disco disk) {
        try {
            return Integer.parseInt(disk.getBahia());
        } catch (NumberFormatException | NullPointerException exception) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Corrige las asociaciones de bandeja inválidas antes de cambiar la capacidad del grabador.");
        }
    }

    private int trayNumber(String position) {
        if (position == null || !position.matches("D[0-9]{2}")) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Corrige las posiciones de bandeja inválidas antes de cambiar la capacidad del grabador.");
        }
        return Integer.parseInt(position.substring(1));
    }

    @Override
    public void delete(Long id) {
        if (bandejaRepository.existsByGrabadorId(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede eliminar un grabador que tiene bandejas registradas.");
        }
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

    private void validateUnitAssociation(Grabador grabador, Long currentGrabadorId) {
        Unidad requestedUnit = grabador.getUnidad();
        if (requestedUnit == null) {
            return;
        }

        Unidad unit = unidadRepository.findByIdForUpdate(requestedUnit.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unidad no encontrada"));
        if (unit.getTerminal() == null || grabador.getTerminal() == null
                || !unit.getTerminal().getId().equals(grabador.getTerminal().getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La unidad y el grabador deben pertenecer al mismo terminal.");
        }

        boolean alreadyAssigned = currentGrabadorId == null
                ? grabadorRepository.existsByUnidadId(unit.getId())
                : grabadorRepository.existsByUnidadIdAndIdNot(unit.getId(), currentGrabadorId);
        if (alreadyAssigned) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La unidad ya tiene un grabador asignado.");
        }
        grabador.setUnidad(unit);
    }
}
