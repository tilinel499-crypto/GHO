package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.repository.TerminalRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

@Service
@Transactional
public class TerminalDefaultService {
    public static final String DEFAULT_TERMINAL_NAME = "Atlacomulco";

    private final TerminalRepository terminalRepository;

    public TerminalDefaultService(TerminalRepository terminalRepository) {
        this.terminalRepository = terminalRepository;
    }

    public Terminal requireDefaultTerminal() {
        Terminal terminal = terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(DEFAULT_TERMINAL_NAME)
                .orElseGet(this::createDefaultTerminal);
        if (!terminal.isActivo()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La terminal predeterminada Atlacomulco está inactiva. Reactívala antes de registrar nuevos activos.");
        }
        return terminal;
    }

    public Terminal resolveForDisk(String terminalName) {
        if (terminalName == null || terminalName.isBlank()
                || DEFAULT_TERMINAL_NAME.equalsIgnoreCase(terminalName.trim())) {
            return requireDefaultTerminal();
        }
        return terminalRepository.findFirstByNombreIgnoreCaseOrderByIdAsc(terminalName.trim()).orElse(null);
    }

    private Terminal createDefaultTerminal() {
        Terminal terminal = new Terminal();
        terminal.setNombre(DEFAULT_TERMINAL_NAME);
        terminal.setUbicacion(DEFAULT_TERMINAL_NAME);
        terminal.setEstado("Activa");
        terminal.setActivo(true);
        terminal.setFechaCreacion(LocalDateTime.now());
        return terminalRepository.saveAndFlush(terminal);
    }
}
