package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Disco;
import mx.gho.trazabilidad.entity.Grabador;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Unidad;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Set;
import java.util.LinkedHashSet;
import java.text.Normalizer;
import java.util.Locale;

@Service
@Transactional(readOnly = true)
public class TerminalAccessService {
    private final UsuarioRepository usuarioRepository;
    private final UnidadRepository unidadRepository;
    private final TerminalRepository terminalRepository;

    public TerminalAccessService(UsuarioRepository usuarioRepository, UnidadRepository unidadRepository,
            TerminalRepository terminalRepository) {
        this.usuarioRepository = usuarioRepository;
        this.unidadRepository = unidadRepository;
        this.terminalRepository = terminalRepository;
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
        String role = user.getRol() == null ? null : user.getRol().getNombre();
        if ("Gerente".equals(role)) {
            if (user.getTerminal() != null) {
                terminals.put(user.getTerminal().getId(), user.getTerminal());
            }
            collectSupervisedTerminals(user, terminals);
        } else if (user.getTerminal() != null) {
            terminals.put(user.getTerminal().getId(), user.getTerminal());
        }
        if ("Jefe".equals(role)) {
            user.getTerminalesACargo().forEach(terminal -> terminals.put(terminal.getId(), terminal));
        }
        if (terminals.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "La cuenta no tiene una terminal asignada. Solicita la asignación a Administración.");
        }
        return new ArrayList<>(terminals.values());
    }

    private void collectSupervisedTerminals(Usuario supervisor, LinkedHashMap<Long, Terminal> terminals) {
        java.util.ArrayDeque<Usuario> pending = new java.util.ArrayDeque<>();
        java.util.Set<Long> visited = new java.util.HashSet<>();
        usuarioRepository.findAllByJefe_IdOrderByNombreAsc(supervisor.getId()).forEach(pending::add);
        while (!pending.isEmpty()) {
            Usuario report = pending.removeFirst();
            if (report.getId() != null && !visited.add(report.getId())) continue;
            if (report.getTerminal() != null) terminals.put(report.getTerminal().getId(), report.getTerminal());
            report.getTerminalesACargo().forEach(terminal -> terminals.put(terminal.getId(), terminal));
            usuarioRepository.findAllByJefe_IdOrderByNombreAsc(report.getId()).forEach(pending::add);
        }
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

    public boolean isJefe(String username) {
        return usuarioRepository.findByUsername(username)
                .map(Usuario::getRol)
                .map(role -> "Jefe".equals(role.getNombre()))
                .orElse(false);
    }

    public List<Usuario> requireJefeTeam(String username) {
        Usuario chief = usuarioRepository.findByUsername(username)
                .filter(user -> user.getRol() != null && "Jefe".equals(user.getRol().getNombre()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "La cuenta no tiene un equipo Jefe asignado."));
        return usuarioRepository.findAllByJefe_IdOrderByNombreAsc(chief.getId());
    }

    public boolean isResponsibleForJefeTeam(String username, String responsible) {
        return isResponsibleForJefeTeam(jefeTeamAliases(username), responsible);
    }

    public Set<String> jefeTeamAliases(String username) {
        Usuario chief = usuarioRepository.findByUsername(username).orElse(null);
        if (chief == null || chief.getRol() == null || !"Jefe".equals(chief.getRol().getNombre())) return Set.of();
        Set<String> aliases = new LinkedHashSet<>();
        addPersonAliases(aliases, chief);
        usuarioRepository.findAllByJefe_IdOrderByNombreAsc(chief.getId())
                .forEach(member -> addPersonAliases(aliases, member));
        return aliases;
    }

    public List<String> jefeTeamResponsibleValues(String username) {
        Usuario chief = usuarioRepository.findByUsername(username).orElse(null);
        if (chief == null || chief.getRol() == null || !"Jefe".equals(chief.getRol().getNombre())) return List.of();
        Set<String> values = new LinkedHashSet<>();
        addPersonValues(values, chief);
        usuarioRepository.findAllByJefe_IdOrderByNombreAsc(chief.getId())
                .forEach(member -> addPersonValues(values, member));
        return List.copyOf(values);
    }

    public boolean isResponsibleForJefeTeam(Set<String> aliases, String responsible) {
        return responsible != null && !responsible.isBlank()
                && aliases.contains(normalizePersonName(responsible));
    }

    private void addPersonAliases(Set<String> aliases, Usuario user) {
        if (user.getUsername() != null) aliases.add(normalizePersonName(user.getUsername()));
        if (user.getNombre() != null) aliases.add(normalizePersonName(user.getNombre()));
    }

    private void addPersonValues(Set<String> values, Usuario user) {
        if (user.getUsername() != null) values.add(user.getUsername());
        if (user.getNombre() != null) values.add(user.getNombre());
    }

    public void requireJefeTeamResponsible(String username, String responsible) {
        if (isJefe(username) && !isResponsibleForJefeTeam(username, responsible)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes asignar trabajo a tu equipo explícitamente vinculado.");
        }
    }

    public void requireCoordinatorResponsible(String username, String terminalName, String responsible) {
        Usuario coordinator = usuarioRepository.findByUsername(username).orElse(null);
        if (coordinator == null || coordinator.getRol() == null
                || !"Coordinador".equals(coordinator.getRol().getNombre())) {
            return;
        }

        if (!hasText(terminalName) || !hasText(responsible)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "La terminal y el responsable deben estar definidos para asignar una orden.");
        }
        Terminal terminal = requireUserTerminals(username).stream()
                .filter(assigned -> assigned.getNombre().equalsIgnoreCase(terminalName.trim()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Solo puedes asignar trabajo dentro de tu terminal."));
        boolean assignedToActiveStaff = List.of("Tecnico", "Auxiliar").stream()
                .flatMap(role -> usuarioRepository
                        .findByActivoTrueAndRol_NombreAndTerminal_IdOrderByNombreAsc(role, terminal.getId()).stream())
                .anyMatch(staff -> (staff.getUsername() != null
                        && normalizePersonName(staff.getUsername()).equals(normalizePersonName(responsible)))
                        || (staff.getNombre() != null
                        && normalizePersonName(staff.getNombre()).equals(normalizePersonName(responsible))));
        if (!assignedToActiveStaff) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo puedes asignar órdenes a personal Técnico o Auxiliar activo de tu terminal.");
        }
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

    private String normalizePersonName(String value) {
        return Normalizer.normalize(value.trim(), Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "")
                .replaceAll("\\s+", " ")
                .toLowerCase(Locale.ROOT);
    }
}
