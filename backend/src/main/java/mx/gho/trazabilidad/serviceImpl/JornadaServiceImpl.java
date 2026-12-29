package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.dto.response.JornadaEmpleadoResponse;
import mx.gho.trazabilidad.dto.response.JornadaPersonalResponse;
import mx.gho.trazabilidad.entity.RegistroJornada;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.RegistroJornadaRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import mx.gho.trazabilidad.service.JornadaService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Service
@Transactional
public class JornadaServiceImpl implements JornadaService {
    private static final Set<String> STAFF_ROLES = Set.of("Tecnico", "Auxiliar");
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("America/Mexico_City");

    private final RegistroJornadaRepository jornadaRepository;
    private final UsuarioRepository usuarioRepository;
    private final TerminalAccessService terminalAccessService;

    public JornadaServiceImpl(RegistroJornadaRepository jornadaRepository,
            UsuarioRepository usuarioRepository, TerminalAccessService terminalAccessService) {
        this.jornadaRepository = jornadaRepository;
        this.usuarioRepository = usuarioRepository;
        this.terminalAccessService = terminalAccessService;
    }

    @Override
    @Transactional(readOnly = true)
    public JornadaPersonalResponse findMyDay(String username) {
        Usuario user = requireActiveUser(username);
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        return summarize(user.getId(), today, Instant.now());
    }

    @Override
    public JornadaPersonalResponse start(String username) {
        Usuario user = requireActiveUser(username);
        if (jornadaRepository.findFirstByUsuario_IdAndFinIsNullOrderByInicioDesc(user.getId()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Ya tienes una jornada iniciada.");
        }

        RegistroJornada record = new RegistroJornada();
        record.setUsuario(user);
        record.setInicio(Instant.now());
        jornadaRepository.saveAndFlush(record);
        return summarize(user.getId(), LocalDate.now(BUSINESS_ZONE), Instant.now());
    }

    @Override
    public JornadaPersonalResponse finish(String username) {
        Usuario user = requireActiveUser(username);
        RegistroJornada record = jornadaRepository
                .findFirstByUsuario_IdAndFinIsNullOrderByInicioDesc(user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.CONFLICT, "No tienes una jornada iniciada para finalizar."));
        Instant now = Instant.now();
        record.setFin(now);
        jornadaRepository.saveAndFlush(record);
        return summarize(user.getId(), LocalDate.now(BUSINESS_ZONE), now);
    }

    @Override
    @Transactional(readOnly = true)
    public List<JornadaEmpleadoResponse> findTeamToday(String requesterUsername) {
        Usuario requester = requireActiveUser(requesterUsername);
        List<Usuario> team;
        if ("Administrador".equals(requester.getRol().getNombre())) {
            team = usuarioRepository.findAll().stream()
                    .filter(user -> user.getRol() != null && STAFF_ROLES.contains(user.getRol().getNombre()))
                    .toList();
        } else if ("Jefe".equals(requester.getRol().getNombre())) {
            List<Long> terminalIds = terminalAccessService.requireUserTerminals(requesterUsername).stream()
                    .map(Terminal::getId)
                    .toList();
            team = usuarioRepository.findAllByJefe_IdOrderByNombreAsc(requester.getId()).stream()
                    .filter(user -> user.getTerminal() != null && terminalIds.contains(user.getTerminal().getId()))
                    .filter(user -> user.getRol() != null && STAFF_ROLES.contains(user.getRol().getNombre()))
                    .toList();
        } else {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Solo Administración o Jefatura puede consultar el estado de su personal.");
        }

        if (team.isEmpty()) return List.of();
        LocalDate today = LocalDate.now(BUSINESS_ZONE);
        Instant now = Instant.now();
        Instant dayStart = today.atStartOfDay(BUSINESS_ZONE).toInstant();
        Instant dayEnd = today.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        List<Long> userIds = team.stream().map(Usuario::getId).toList();
        List<RegistroJornada> records = jornadaRepository.findOverlappingForUsers(
                userIds, dayStart, dayEnd);
        Map<Long, List<RegistroJornada>> recordsByUser = new HashMap<>();
        records.forEach(record -> recordsByUser
                .computeIfAbsent(record.getUsuario().getId(), ignored -> new ArrayList<>())
                .add(record));

        return team.stream().map(user -> {
            List<RegistroJornada> userRecords = recordsByUser.getOrDefault(user.getId(), List.of());
            RegistroJornada activeRecord = userRecords.stream()
                    .filter(record -> record.getFin() == null)
                    .findFirst()
                    .orElse(null);
            return new JornadaEmpleadoResponse(
                    user.getId(),
                    user.getNombre(),
                    user.getUsername(),
                    user.getRol().getNombre(),
                    user.getTerminal() == null ? null : user.getTerminal().getNombre(),
                    user.isActivo(),
                    activeRecord != null,
                    activeRecord == null ? null : activeRecord.getInicio(),
                    totalMinutes(userRecords, dayStart, dayEnd, now));
        }).toList();
    }

    private JornadaPersonalResponse summarize(Long userId, LocalDate day, Instant now) {
        Instant dayStart = day.atStartOfDay(BUSINESS_ZONE).toInstant();
        Instant dayEnd = day.plusDays(1).atStartOfDay(BUSINESS_ZONE).toInstant();
        List<RegistroJornada> records = jornadaRepository.findOverlappingForUser(userId, dayStart, dayEnd);
        RegistroJornada activeRecord = records.stream()
                .filter(record -> record.getFin() == null)
                .findFirst()
                .orElse(null);
        List<JornadaPersonalResponse.RegistroResponse> recordResponses = records.stream()
                .map(record -> new JornadaPersonalResponse.RegistroResponse(
                        record.getId(),
                        record.getInicio(),
                        record.getFin(),
                        minutesForDay(record, dayStart, dayEnd, now)))
                .toList();
        return new JornadaPersonalResponse(
                day,
                activeRecord != null,
                activeRecord == null ? null : activeRecord.getInicio(),
                totalMinutes(records, dayStart, dayEnd, now),
                recordResponses);
    }

    private long totalMinutes(List<RegistroJornada> records, Instant dayStart, Instant dayEnd, Instant now) {
        return records.stream().mapToLong(record -> minutesForDay(record, dayStart, dayEnd, now)).sum();
    }

    private long minutesForDay(RegistroJornada record, Instant dayStart,
            Instant dayEnd, Instant now) {
        Instant start = record.getInicio().isAfter(dayStart) ? record.getInicio() : dayStart;
        Instant rawEnd = record.getFin() == null ? now : record.getFin();
        Instant end = rawEnd.isBefore(dayEnd) ? rawEnd : dayEnd;
        return end.isAfter(start) ? Duration.between(start, end).toMinutes() : 0;
    }

    private Usuario requireActiveUser(String username) {
        return usuarioRepository.findByUsername(username)
                .filter(Usuario::isActivo)
                .filter(user -> user.getRol() != null)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN, "La cuenta no puede registrar ni consultar jornadas."));
    }
}
