package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Region;
import mx.gho.trazabilidad.repository.BandejaRepository;
import mx.gho.trazabilidad.repository.RegionRepository;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.service.TerminalService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Locale;

@Service
public class TerminalServiceImpl implements TerminalService {

    private final TerminalRepository terminalRepository;
    private final BandejaRepository bandejaRepository;
    private final RegionRepository regionRepository;

    public TerminalServiceImpl(TerminalRepository terminalRepository, BandejaRepository bandejaRepository,
            RegionRepository regionRepository) {
        this.terminalRepository = terminalRepository;
        this.bandejaRepository = bandejaRepository;
        this.regionRepository = regionRepository;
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
    @Transactional
    public Terminal save(Terminal terminal) {
        String codigo = normalizeCode(terminal.getCodigo());
        if (terminal.getId() == null) {
            validateUniqueCode(codigo, null);
            terminal.setCodigo(codigo);
            return terminalRepository.save(terminal);
        }

        Terminal actual = terminalRepository.findByIdForUpdate(terminal.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada"));
        actual.setNombre(terminal.getNombre());
        actual.setUbicacion(terminal.getUbicacion());
        actual.setEstado(terminal.getEstado());
        actual.setActivo(terminal.isActivo());
        if (codigo != null && !codigo.equalsIgnoreCase(actual.getCodigo())) {
            validateCodeChange(actual, codigo);
            actual.setCodigo(codigo);
        }
        return terminalRepository.save(actual);
    }

    @Override
    @Transactional
    public Terminal update(Long id, Terminal terminal) {
        Terminal actual = terminalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada"));

        actual.setNombre(terminal.getNombre());
        actual.setUbicacion(terminal.getUbicacion());
        actual.setEstado(terminal.getEstado());
        actual.setActivo(terminal.isActivo());
        String codigo = normalizeCode(terminal.getCodigo());
        if (codigo != null && !codigo.equalsIgnoreCase(actual.getCodigo())) {
            validateCodeChange(actual, codigo);
            actual.setCodigo(codigo);
        }

        return terminalRepository.save(actual);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Terminal terminal = terminalRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada"));
        if (bandejaRepository.existsByGrabador_Terminal_Id(id)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede eliminar un terminal con bandejas registradas.");
        }
        terminalRepository.delete(terminal);
    }

    @Override
    public List<Terminal> findByEstado(String estado) {
        return terminalRepository.findByEstado(estado);
    }

    @Override
    public Terminal findByNombre(String nombre) {
        return terminalRepository.findByNombre(nombre).orElse(null);
    }

    @Override
    @Transactional
    public Terminal assignRegion(Long terminalId, Long regionId) {
        Terminal terminal = terminalRepository.findByIdForUpdate(terminalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Terminal no encontrada."));
        Region region = regionRepository.findById(regionId)
                .filter(Region::isActiva)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Región activa no encontrada."));
        terminal.setRegion(region);
        return terminalRepository.save(terminal);
    }

    private String normalizeCode(String codigo) {
        if (codigo == null || codigo.isBlank()) {
            return null;
        }
        String normalized = codigo.trim().toUpperCase(Locale.ROOT);
        if (!normalized.matches("[A-Z0-9]{2,10}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "El código del terminal debe tener de 2 a 10 letras o números.");
        }
        return normalized;
    }

    private void validateUniqueCode(String codigo, Long currentId) {
        if (codigo == null) {
            return;
        }
        boolean exists = currentId == null
                ? terminalRepository.existsByCodigoIgnoreCase(codigo)
                : terminalRepository.existsByCodigoIgnoreCaseAndIdNot(codigo, currentId);
        if (exists) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "El código del terminal ya está registrado.");
        }
    }

    private void validateCodeChange(Terminal terminal, String codigo) {
        validateUniqueCode(codigo, terminal.getId());
        if (bandejaRepository.existsByGrabador_Terminal_Id(terminal.getId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "No se puede cambiar el código del terminal después de registrar sus bandejas.");
        }
    }
}