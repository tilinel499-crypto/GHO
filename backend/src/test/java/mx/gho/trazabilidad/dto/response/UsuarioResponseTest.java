package mx.gho.trazabilidad.dto.response;

import mx.gho.trazabilidad.entity.Rol;
import mx.gho.trazabilidad.entity.Terminal;
import mx.gho.trazabilidad.entity.Usuario;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class UsuarioResponseTest {
    @Test
    void includesAdditionalTerminalsAssignedToChiefAccounts() {
        Rol role = new Rol();
        role.setNombre("Jefe");
        Terminal primary = terminal(4L);
        Terminal additional = terminal(9L);
        Usuario chief = new Usuario();
        chief.setRol(role);
        chief.setTerminal(primary);
        chief.getTerminalesACargo().add(additional);

        UsuarioResponse response = UsuarioResponse.from(chief);

        assertEquals(java.util.List.of(9L), response.terminalesACargoIds());
    }

    private Terminal terminal(Long id) {
        Terminal terminal = new Terminal();
        terminal.setId(id);
        return terminal;
    }
}
