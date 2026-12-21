package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;

@Service
@Transactional(readOnly = true)
public class TerminalAccessService {
    private final UsuarioRepository usuarioRepository;
    private final UnidadRepository unidadRepository;

    public TerminalAccessService(UsuarioRepository usuarioRepository, UnidadRepository unidadRepository) {
        this.usuarioRepository = usuarioRepository;
        this.unidadRepository = unidadRepository;
    }

    public Terminal requireUserTerminal(String username) {
        List<Terminal> terminals = requireUserTerminals(username);
        return terminals.get(0);
    }

    public List<Terminal> requireUserTerminals(String username) {
        Usuario user = usuarioRepository.findByUsername(username)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "La cuenta no tiene una terminal asignada. Solicita la asignación a Administración."));
        LinkedHashMap<Long, Terminal> terminals = new LinkedHashMap<>();
        if (user.getTerminal() != null) {
            terminals.put(user.getTerminal().getId(), user.getTerminal());
        }
        if (user.getRol() != null && "Jefe".equals(user.getRol().getNombre())) {
            user.getTerminalesACargo().forEach(terminal -> terminals.put(terminal.getId(), terminal));
        }
        if (terminals.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "La cuenta no tiene una terminal asignada. Solicita la asignación a Administración.");
        }
        return new ArrayList<>(terminals.values());
    }

    public boolean hasTerminalAccess(String username, Terminal terminal) {
        if (terminal == null) return false;
        return requireUserTerminals(username).stream()
                .anyMatch(assigned -> assigned.getId().equals(terminal.getId()));
    }

    public Terminal userTerminalOrNull(String username) {
        return usuarioRepository.findByUsername(username)
                .map(Usuario::getTerminal)
                .orElse(null);
    }

    public void requireUnitAccess(Unidad unit, String username, boolean globalAccess) {
        if (globalAccess) return;
        if (!hasTerminalAccess(username, unit.getTerminal())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes operar una unidad asignada a otra terminal.");
        }
    }

    public void requireDiskAccess(Disco disk, String username, boolean globalAccess) {
        if (globalAccess) return;
        if (requireUserTerminals(username).stream().noneMatch(terminal -> canAccessDisk(disk, terminal))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes consultar ni modificar un disco asignado a otra terminal.");
        }
    }

    public boolean canAccessDisk(Disco disk, Terminal terminal) {
        Terminal currentTerminal = disk.getTerminalActual();
        if (currentTerminal == null && disk.getUnidadActual() != null) {
            currentTerminal = disk.getUnidadActual().getTerminal();
        }
        if (currentTerminal == null && hasText(disk.getUnidadClave())) {
            currentTerminal = unidadRepository.findByClave(disk.getUnidadClave())
                    .map(Unidad::getTerminal)
                    .orElse(null);
            if (currentTerminal == null) return false;
        }
        if (currentTerminal != null) {
            return terminal.getId().equals(currentTerminal.getId());
        }
        if (hasText(disk.getTerminalNombre())) {
            return terminal.getNombre().equalsIgnoreCase(disk.getTerminalNombre().trim());
        }
        return false;
    }

    public void requireNewDiskTerminal(String terminalName, String unitKey, String username, boolean globalAccess) {
        if (globalAccess) return;
        List<Terminal> terminals = requireUserTerminals(username);
        if (!hasText(terminalName) || terminals.stream()
                .noneMatch(terminal -> terminal.getNombre().equalsIgnoreCase(terminalName.trim()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes registrar discos para tu terminal asignada.");
        }
        if (hasText(unitKey)) {
            Unidad unit = unidadRepository.findByClave(unitKey.trim())
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "La unidad no existe"));
            requireUnitAccess(unit, username, false);
        }
    }

    public void requireDiskLocationUnchanged(Disco disk, String requestedTerminal, String requestedUnit,
            String username, boolean globalAccess) {
        if (globalAccess) return;
        requireDiskAccess(disk, username, false);
        String currentTerminal = disk.getTerminalActual() == null
                ? disk.getTerminalNombre()
                : disk.getTerminalActual().getNombre();
        String currentUnit = disk.getUnidadActual() == null
                ? disk.getUnidadClave()
                : disk.getUnidadActual().getClave();
        requireSameLocation(currentTerminal, currentUnit, requestedTerminal, requestedUnit);
    }

    public void requireDiskLocationFieldsUnchanged(Disco disk, String requestedTerminal, String requestedUnit,
            String username, boolean globalAccess) {
        if (globalAccess) return;
        requireDiskAccess(disk, username, false);
        String currentTerminal = disk.getTerminalActual() == null
                ? disk.getTerminalNombre()
                : disk.getTerminalActual().getNombre();
        String currentUnit = disk.getUnidadActual() == null
                ? disk.getUnidadClave()
                : disk.getUnidadActual().getClave();
        if ((requestedTerminal != null && !sameLocationValue(currentTerminal, requestedTerminal))
                || (requestedUnit != null && !sameLocationValue(currentUnit, requestedUnit))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo Administración o Supervisión puede cambiar la terminal o unidad de un disco.");
        }
    }

    public void requireDestinationAccess(Terminal destination, String username, boolean globalAccess) {
        if (globalAccess) return;
        if (!hasTerminalAccess(username, destination)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes mover discos dentro de tu terminal asignada.");
        }
    }

    public void requireRecorderAccess(Grabador recorder, String username, boolean globalAccess) {
        if (globalAccess) return;
        List<Terminal> assigned = requireUserTerminals(username);
        Terminal recorderTerminal = recorder.getTerminal();
        if (recorderTerminal == null && recorder.getUnidad() != null) {
            recorderTerminal = recorder.getUnidad().getTerminal();
        }
        Long recorderTerminalId = recorderTerminal == null ? null : recorderTerminal.getId();
        if (recorderTerminalId == null || assigned.stream()
                .noneMatch(terminal -> terminal.getId().equals(recorderTerminalId))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "No puedes asociar un disco a un grabador de otra terminal.");
        }
    }

    private boolean sameLocationValue(String current, String requested) {
        String normalizedCurrent = hasText(current) ? current.trim() : null;
        String normalizedRequested = hasText(requested) ? requested.trim() : null;
        return normalizedCurrent == null
                ? normalizedRequested == null
                : normalizedRequested != null && normalizedCurrent.equalsIgnoreCase(normalizedRequested);
    }

    private void requireSameLocation(String currentTerminal, String currentUnit,
            String requestedTerminal, String requestedUnit) {
        if (!sameLocationValue(currentTerminal, requestedTerminal)
                || !sameLocationValue(currentUnit, requestedUnit)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo Administración o Supervisión puede cambiar la terminal o unidad de un disco.");
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
