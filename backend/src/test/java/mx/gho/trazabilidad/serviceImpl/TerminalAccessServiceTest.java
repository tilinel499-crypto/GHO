package mx.gho.trazabilidad.serviceImpl;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import mx.gho.trazabilidad.repository.TerminalRepository;
import mx.gho.trazabilidad.repository.UnidadRepository;
import mx.gho.trazabilidad.repository.UsuarioRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TerminalAccessServiceTest {
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private UnidadRepository unidadRepository;
    @Mock private TerminalRepository terminalRepository;

    @Test
    void gerenteCanReadAllTerminalsWithoutAnAssignedTerminal() {
        Terminal north = terminal(1L, "Norte");
        Terminal south = terminal(2L, "Sur");
        Usuario manager = user("gerente", "Gerente");
        when(usuarioRepository.findByUsername("gerente")).thenReturn(Optional.of(manager));
        when(terminalRepository.findAll()).thenReturn(List.of(north, south));

        List<Terminal> accessible = service().requireUserTerminals("gerente");

        assertEquals(List.of(1L, 2L), accessible.stream().map(Terminal::getId).toList());
    }

    @Test
    void jefeCanReadOnlyTheirAssignedTerminals() {
        Terminal home = terminal(1L, "Norte");
        Terminal managed = terminal(2L, "Sur");
        Usuario chief = user("jefe", "Jefe");
        chief.setTerminal(home);
        chief.getTerminalesACargo().add(managed);
        when(usuarioRepository.findByUsername("jefe")).thenReturn(Optional.of(chief));

        List<Terminal> accessible = service().requireUserTerminals("jefe");

        assertEquals(List.of(1L, 2L), accessible.stream().map(Terminal::getId).toList());
    }

    @Test
    void jefeCanMatchDirectReportByUsernameOrAccentInsensitiveNameOnly() {
        Usuario chief = user("jefe", "Jefe");
        chief.setId(4L);
        Usuario report = user("tecnico-1", "Tecnico");
        report.setId(5L);
        report.setNombre("José Pérez");
        when(usuarioRepository.findByUsername("jefe")).thenReturn(Optional.of(chief));
        when(usuarioRepository.findAllByJefe_IdOrderByNombreAsc(4L)).thenReturn(List.of(report));

        assertTrue(service().isResponsibleForJefeTeam("jefe", "Jose Perez"));
        assertTrue(service().isResponsibleForJefeTeam("jefe", "tecnico-1"));
        assertFalse(service().isResponsibleForJefeTeam("jefe", "Otra persona"));
    }

    private TerminalAccessService service() {
        return new TerminalAccessService(usuarioRepository, unidadRepository, terminalRepository);
    }

    private Usuario user(String username, String roleName) {
        Rol role = new Rol();
        role.setNombre(roleName);
        Usuario user = new Usuario();
        user.setUsername(username);
        user.setRol(role);
        user.setActivo(true);
        return user;
    }

    private Terminal terminal(Long id, String name) {
        Terminal terminal = new Terminal();
        terminal.setId(id);
        terminal.setNombre(name);
        return terminal;
    }
}
